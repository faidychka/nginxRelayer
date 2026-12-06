import asyncio
import os
import re
import shutil
import subprocess
import time
from pathlib import Path
from typing import List, Dict, Any, Tuple, Optional
import datetime
from cryptography import x509
from cryptography.x509.oid import NameOID
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa

from app.config import (
    NGINX_CONF_PATH,
    NGINX_LOG_PATH,
    NGINX_BIN,
    IS_NGINX_AVAILABLE,
    PANEL_CERT_PATH,
    PANEL_KEY_PATH,
    APP_PORT
)
from app.database import get_enabled_nodes, get_panel_settings, get_stream_settings, STREAM_DEFAULTS

from app.ssl_manager import generate_enhanced_self_signed_cert, ACME_WEBROOT_DIR

# Global lock to prevent concurrent config changes
nginx_lock = asyncio.Lock()

def sanitize_upstream_name(node_id: int, domain: str) -> str:
    cleaned = re.sub(r'[^a-zA-Z0-9_]', '_', domain)
    return f"backend_{node_id}_{cleaned}"

def generate_self_signed_cert(domain: str = "panel.local") -> Tuple[str, str]:
    """Generates an enhanced modern RFC 5280 compliant self-signed x509 TLS certificate."""
    return generate_enhanced_self_signed_cert(domain)

def ensure_panel_ssl_cert(panel_settings: Dict[str, Any]) -> Tuple[str, str]:
    """
    Ensures panel.crt and panel.key exist with correct permissions.
    If custom cert/key are provided, writes them.
    If Let's Encrypt is active and certs exist, keeps them.
    Otherwise, generates enhanced self-signed cert.
    Returns normalized forward-slash paths for Nginx config.
    """
    PANEL_CERT_PATH.parent.mkdir(parents=True, exist_ok=True)
    raw_domain = panel_settings.get("domain") or "panel.local"
    domain = re.sub(r'^https?://', '', raw_domain).split('/')[0].split(':')[0].strip().lower() or "panel.local"
    cert_type = panel_settings.get("cert_type", "self_signed")
    custom_cert = panel_settings.get("custom_cert", "").strip()
    custom_key = panel_settings.get("custom_key", "").strip()

    if cert_type == "custom" and custom_cert and custom_key:
        PANEL_CERT_PATH.write_text(custom_cert, encoding="utf-8")
        PANEL_KEY_PATH.write_text(custom_key, encoding="utf-8")
    elif cert_type == "letsencrypt" and PANEL_CERT_PATH.exists() and PANEL_KEY_PATH.exists() and PANEL_CERT_PATH.stat().st_size > 500:
        # Keep existing Let's Encrypt certs
        pass
    else:
        # Generate or re-generate enhanced self-signed cert
        cert_pem, key_pem = generate_enhanced_self_signed_cert(domain)
        PANEL_CERT_PATH.write_text(cert_pem, encoding="utf-8")
        PANEL_KEY_PATH.write_text(key_pem, encoding="utf-8")

    try:
        PANEL_CERT_PATH.chmod(0o644)
        PANEL_KEY_PATH.chmod(0o644)
    except Exception:
        pass

    cert_path_str = str(PANEL_CERT_PATH).replace("\\", "/")
    key_path_str = str(PANEL_KEY_PATH).replace("\\", "/")
    return cert_path_str, key_path_str

def generate_nginx_config(
    nodes: List[Dict[str, Any]],
    panel_settings: Optional[Dict[str, Any]] = None,
    stream: Optional[Dict[str, Any]] = None
) -> str:
    """
    Generates Nginx configuration for stream SNI relay and optional panel domain.
    Default has 0 servers. Only enabled servers are added.
    """
    st = {**STREAM_DEFAULTS, **(stream or {})}
    pp = " proxy_protocol" if st["proxy_protocol"] else ""
    map_lines = []
    upstream_blocks = []

    # 1. Panel Domain SNI Routing (if enabled)
    http_block = ""
    if panel_settings and panel_settings.get("enabled") and panel_settings.get("domain"):
        raw_dom = panel_settings["domain"].strip().lower()
        panel_domain = re.sub(r'^https?://', '', raw_dom).split('/')[0].split(':')[0].strip().lower()
        if panel_domain:
            map_lines.append(f"        {panel_domain:<35} panel_internal_backend;")
            upstream_blocks.append(
                "    upstream panel_internal_backend {\n"
                "        server 127.0.0.1:8443;\n"
                "    }"
            )

            cert_file, key_file = ensure_panel_ssl_cert(panel_settings)
            http_block = f"""
http {{
    types {{
        text/html html htm shtml;
        text/css css;
        text/xml xml;
        image/gif gif;
        image/jpeg jpeg jpg;
        application/javascript js;
        application/atom+xml atom;
        application/rss+xml rss;
        font/ttf ttf;
        font/woff woff;
        font/woff2 woff2;
        image/png png;
        image/svg+xml svg svgz;
        image/webp webp;
        application/json json;
    }}
    default_type application/octet-stream;
    sendfile on;

    # Port 80 for Panel Domain: ACME Webroot Challenge + HTTPS 301 Redirect
    server {{
        listen 80;
        server_name {panel_domain} _;

        location /.well-known/acme-challenge/ {{
            root /var/www/certbot;
            try_files $uri =404;
        }}

        location / {{
            return 301 https://$host$request_uri;
        }}
    }}

    # Internal SSL Terminator for Panel Domain
    server {{
        listen 127.0.0.1:8443 ssl default_server{pp};
        server_name {panel_domain} _;

        ssl_certificate {cert_file};
        ssl_certificate_key {key_file};
        ssl_protocols TLSv1.2 TLSv1.3;
        ssl_ciphers HIGH:!aNULL:!MD5;
        ssl_session_cache shared:SSL:10m;
        ssl_session_timeout 1d;

        location / {{
            proxy_pass http://127.0.0.1:{APP_PORT};
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP {"$proxy_protocol_addr" if pp else "$remote_addr"};
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto https;
            proxy_buffering off;
            proxy_read_timeout 300s;
            proxy_connect_timeout 10s;
        }}
    }}
}}
"""

    # 2. VPN Nodes SNI Routing
    for node in nodes:
        node_id = node["id"]
        domain = node["domain"].strip().lower()
        upstream_host = node["upstream_host"].strip()
        port = node["port"]
        backend_name = sanitize_upstream_name(node_id, domain)

        map_lines.append(f"        {domain:<35} {backend_name};")
        upstream_blocks.append(
            f"    upstream {backend_name} {{\n"
            f"        server {upstream_host}:{port};\n"
            f"    }}"
        )

    map_content = "\n".join(map_lines)
    if not map_content:
        map_content = "        # No active upstream servers configured"

    upstreams_content = "\n\n".join(upstream_blocks)
    if upstreams_content:
        upstreams_content = "\n" + upstreams_content + "\n"
    else:
        upstreams_content = ""

    # Ensure log directory exists
    log_dir = NGINX_LOG_PATH.parent
    log_path_str = str(NGINX_LOG_PATH).replace("\\", "/")

    default_backend = "reject_backend"
    fallback_block = ""
    if st["default_action"] == "upstream" and st["default_upstream"]:
        default_backend = "fallback_backend"
        fallback_block = f"""
    upstream fallback_backend {{
        server {st['default_upstream']};
    }}
"""

    log_line = f"access_log {log_path_str} sni_stream;" if st["access_log"] else "access_log off;"
    limit_zone = "limit_conn_zone $binary_remote_addr zone=perip:10m;\n    " if st["limit_conn"] else ""
    server_extra = ""
    if st["limit_conn"]:
        server_extra += f"        limit_conn perip {st['limit_conn']};\n"
    if st["proxy_protocol"]:
        server_extra += "        proxy_protocol on;\n"
    listen_opts = " reuseport" if st["reuseport"] else ""
    if st["so_keepalive"]:
        listen_opts += " so_keepalive=on"

    config = f"""include /etc/nginx/modules-enabled/*.conf;

worker_processes auto;
worker_rlimit_nofile {st['worker_connections'] * 2};

events {{
    worker_connections {st['worker_connections']};
}}
{http_block}
stream {{
    log_format sni_stream '$ssl_preread_server_name $status $bytes_sent $bytes_received $session_time $remote_addr [$time_local]';
    {log_line}
    {limit_zone}tcp_nodelay {"on" if st["tcp_nodelay"] else "off"};

    map $ssl_preread_server_name $backend {{
{map_content}
        default {default_backend};
    }}
{upstreams_content}{fallback_block}
    upstream reject_backend {{
        server 127.0.0.1:1;
    }}

    server {{
        listen {st['listen_port']}{listen_opts};
        proxy_connect_timeout {st['proxy_connect_timeout']}s;
        proxy_timeout {st['proxy_timeout']}s;
        preread_timeout {st['preread_timeout']}s;
{server_extra}
        ssl_preread on;
        proxy_pass $backend;
    }}
}}
"""
    return config

async def ensure_stream_module_installed() -> bool:
    """
    Checks if Nginx stream module is enabled or installed.
    If 50-mod-stream.conf is in modules-available but not modules-enabled, enables it.
    If not installed, attempts to install via apt-get install -y libnginx-mod-stream.
    """
    if os.name == "nt":
        return True

    modules_enabled = Path("/etc/nginx/modules-enabled")
    modules_available = Path("/etc/nginx/modules-available")

    # Check if stream module is already enabled in modules-enabled
    if modules_enabled.exists():
        for f in modules_enabled.glob("*.conf"):
            try:
                content = f.read_text(encoding="utf-8", errors="ignore")
                if "ngx_stream_module" in content:
                    return True
            except Exception:
                pass

    # If stream conf is in modules-available, link it to modules-enabled
    avail_stream = modules_available / "50-mod-stream.conf"
    if avail_stream.exists():
        try:
            modules_enabled.mkdir(parents=True, exist_ok=True)
            target = modules_enabled / "50-mod-stream.conf"
            if not target.exists():
                os.symlink(str(avail_stream), str(target))
                return True
        except Exception:
            pass

    # Check if .so file exists directly in /usr/lib/nginx/modules
    so_path = Path("/usr/lib/nginx/modules/ngx_stream_module.so")
    if so_path.exists():
        try:
            modules_enabled.mkdir(parents=True, exist_ok=True)
            target = modules_enabled / "50-mod-stream.conf"
            target.write_text("load_module modules/ngx_stream_module.so;\n", encoding="utf-8")
            return True
        except Exception:
            pass

    # If not present, attempt to install via apt-get
    if shutil.which("apt-get"):
        try:
            proc = await asyncio.create_subprocess_exec(
                "apt-get", "install", "-y", "libnginx-mod-stream",
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE
            )
            await proc.communicate()
            if proc.returncode == 0:
                return True
        except Exception:
            pass

    return False

# result of the last apply, shown by the relay check
last_apply: Dict[str, Any] = {"ok": None, "message": "", "at": 0.0, "skipped": []}


async def apply_nginx_config() -> Tuple[bool, str]:
    """
    Gathers enabled nodes, builds config, validates with nginx -t and applies with reload.
    A node whose upstream does not resolve is left out instead of failing the whole relay.
    Thread/async safe with nginx_lock.
    """
    async with nginx_lock:
        nodes = await get_enabled_nodes()
        skipped: List[Dict[str, Any]] = []
        while True:
            ok, msg = await _apply_nodes(nodes)
            m = re.search(r'host not found in upstream "([^"]+)"', msg)
            bad = [n for n in nodes if m and f"{n['upstream_host'].strip()}:{n['port']}" == m.group(1)]
            if ok or not bad:
                break
            skipped += bad
            nodes = [n for n in nodes if n not in bad]
        if skipped:
            names = ", ".join(f"{n['name']} ({n['upstream_host']})" for n in skipped)
            msg += f". Пропущены ноды, чей адрес не резолвится: {names}"
        last_apply.update(ok=ok, message=msg, at=time.time(), skipped=[n["name"] for n in skipped])
        return ok, msg


async def _apply_nodes(nodes: List[Dict[str, Any]]) -> Tuple[bool, str]:
    """Builds the config for these nodes, validates it with nginx -t, applies with reload; rolls back on failure."""
    panel_settings = await get_panel_settings()
    new_config_text = generate_nginx_config(nodes, panel_settings, await get_stream_settings())

    # Dev / fallback mode if nginx is not available on this host
    if not IS_NGINX_AVAILABLE:
        dev_conf_path = NGINX_CONF_PATH
        try:
            dev_conf_path.parent.mkdir(parents=True, exist_ok=True)
            dev_conf_path.write_text(new_config_text, encoding="utf-8")
            return True, "Configuration generated (Development/Simulation Mode - Nginx binary not active)"
        except Exception as e:
            return False, f"Failed to write mock config: {str(e)}"

    # Production mode on Linux with Nginx
    conf_path = NGINX_CONF_PATH
    conf_dir = conf_path.parent
    conf_dir.mkdir(parents=True, exist_ok=True)
    NGINX_LOG_PATH.parent.mkdir(parents=True, exist_ok=True)

    tmp_conf_path = conf_dir / "nginx.conf.tmp"
    bak_conf_path = conf_dir / "nginx.conf.bak"

    try:
        # 1. Write proposed config to temporary file
        tmp_conf_path.write_text(new_config_text, encoding="utf-8")

        # 2. Test temp configuration
        test_proc = await asyncio.create_subprocess_exec(
            NGINX_BIN, "-t", "-c", str(tmp_conf_path),
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE
        )
        stdout, stderr = await test_proc.communicate()

        if test_proc.returncode != 0:
            err_msg = stderr.decode().strip() or stdout.decode().strip()

            # If missing stream directive, attempt auto-enabling/installing stream module and re-test
            if 'unknown directive "stream"' in err_msg:
                installed = await ensure_stream_module_installed()
                if installed:
                    retry_proc = await asyncio.create_subprocess_exec(
                        NGINX_BIN, "-t", "-c", str(tmp_conf_path),
                        stdout=subprocess.PIPE,
                        stderr=subprocess.PIPE
                    )
                    r_out, r_err = await retry_proc.communicate()
                    if retry_proc.returncode == 0:
                        test_proc = retry_proc
                        err_msg = ""
                    else:
                        err_msg = r_err.decode().strip() or r_out.decode().strip()

            if test_proc.returncode != 0:
                if tmp_conf_path.exists():
                    tmp_conf_path.unlink()
                if 'unknown directive "stream"' in err_msg:
                    return False, (
                        "Модуль Nginx Stream не установлен. "
                        "Выполните в терминале: apt-get install -y libnginx-mod-stream && systemctl restart nginx"
                    )
                return False, f"Nginx validation failed: {err_msg}"

        # 3. Backup existing configuration if present
        if conf_path.exists():
            shutil.copy2(conf_path, bak_conf_path)

        # 4. Atomic move tmp to destination
        tmp_conf_path.replace(conf_path)

        # 5. Reload Nginx
        reload_proc = await asyncio.create_subprocess_exec(
            NGINX_BIN, "-s", "reload",
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE
        )
        r_stdout, r_stderr = await reload_proc.communicate()

        if reload_proc.returncode != 0:
            # nginx master not running (crashed / first start): start it with the new config
            start_proc = await asyncio.create_subprocess_exec(
                NGINX_BIN, stdout=subprocess.PIPE, stderr=subprocess.PIPE
            )
            await start_proc.communicate()
            if start_proc.returncode == 0:
                return True, "Nginx was not running, started with the new configuration"

        if reload_proc.returncode != 0:
            # Rollback if reload fails
            if bak_conf_path.exists():
                shutil.copy2(bak_conf_path, conf_path)
                await (await asyncio.create_subprocess_exec(NGINX_BIN, "-s", "reload")).communicate()
            err_msg = r_stderr.decode().strip() or r_stdout.decode().strip()
            return False, f"Nginx reload failed, rolled back: {err_msg}"

        return True, "Nginx configuration applied and reloaded successfully"

    except Exception as e:
        # Emergency rollback
        if bak_conf_path.exists():
            shutil.copy2(bak_conf_path, conf_path)
        return False, f"Unexpected error applying Nginx config: {str(e)}"
