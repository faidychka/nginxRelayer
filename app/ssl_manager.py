import os
import re
import socket
import ipaddress
import asyncio
import shutil
import datetime
import subprocess
import logging
from pathlib import Path
from typing import Tuple, Dict, Any, Optional

from cryptography import x509
from cryptography.x509.oid import NameOID, ExtendedKeyUsageOID
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa

from app.config import PANEL_CERT_PATH, PANEL_KEY_PATH, IS_NGINX_AVAILABLE

logger = logging.getLogger("nginx_relay.ssl")

ACME_WEBROOT_DIR = Path("/var/www/certbot")

def generate_enhanced_self_signed_cert(domain: str = "panel.local") -> Tuple[str, str]:
    """
    Generates a modern, strictly RFC 5280 compliant self-signed x509 TLS certificate
    with SubjectAlternativeName (both DNS and IP), ServerAuth ExtendedKeyUsage,
    and BasicConstraints.
    """
    clean_domain = re.sub(r'^https?://', '', domain.strip()).split('/')[0].split(':')[0].strip().lower() or "panel.local"
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    
    subject = issuer = x509.Name([
        x509.NameAttribute(NameOID.COMMON_NAME, clean_domain),
        x509.NameAttribute(NameOID.ORGANIZATION_NAME, "Nginx SNI Stream Relayer"),
        x509.NameAttribute(NameOID.ORGANIZATIONAL_UNIT_NAME, "Web Management Panel"),
    ])

    san_items = []
    # Check if domain is an IP address or hostname
    try:
        ip_obj = ipaddress.ip_address(clean_domain)
        san_items.append(x509.IPAddress(ip_obj))
    except ValueError:
        san_items.append(x509.DNSName(clean_domain))
        if clean_domain != "localhost":
            san_items.append(x509.DNSName("localhost"))
        try:
            san_items.append(x509.IPAddress(ipaddress.ip_address("127.0.0.1")))
        except Exception:
            pass

    now = datetime.datetime.utcnow()
    builder = (
        x509.CertificateBuilder()
        .subject_name(subject)
        .issuer_name(issuer)
        .public_key(key.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(now - datetime.timedelta(days=1))
        .not_valid_after(now + datetime.timedelta(days=3650))
        .add_extension(x509.SubjectAlternativeName(san_items), critical=False)
        .add_extension(x509.BasicConstraints(ca=False, path_length=None), critical=True)
        .add_extension(
            x509.KeyUsage(
                digital_signature=True,
                content_commitment=False,
                key_encipherment=True,
                data_encipherment=False,
                key_agreement=False,
                key_cert_sign=False,
                crl_sign=False,
                encipher_only=False,
                decipher_only=False,
            ),
            critical=True,
        )
        .add_extension(
            x509.ExtendedKeyUsage([
                ExtendedKeyUsageOID.SERVER_AUTH,
                ExtendedKeyUsageOID.CLIENT_AUTH,
            ]),
            critical=False,
        )
    )

    cert = builder.sign(key, hashes.SHA256())

    cert_pem = cert.public_bytes(serialization.Encoding.PEM).decode()
    key_pem = key.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.TraditionalOpenSSL,
        encryption_algorithm=serialization.NoEncryption(),
    ).decode()

    return cert_pem, key_pem


async def check_domain_dns_resolves(domain: str) -> Tuple[bool, str]:
    """Checks if the given domain resolves to any IPv4/IPv6 address via DNS."""
    clean_domain = re.sub(r'^https?://', '', domain.strip()).split('/')[0].split(':')[0].strip().lower()
    
    # If it's already an IP address, DNS is not applicable
    try:
        ipaddress.ip_address(clean_domain)
        return True, clean_domain
    except ValueError:
        pass

    loop = asyncio.get_running_loop()
    try:
        results = await loop.getaddrinfo(clean_domain, 80, family=socket.AF_INET)
        if results:
            ip = results[0][4][0]
            return True, ip
    except Exception as e:
        logger.warning(f"DNS lookup failed for {clean_domain}: {e}")
        return False, str(e)

    return False, "Не удалось разрешить домен"


def is_certbot_installed() -> bool:
    return shutil.which("certbot") is not None


async def ensure_certbot_installed() -> bool:
    """Attempts to install certbot on Debian/Ubuntu systems if missing."""
    if is_certbot_installed():
        return True

    if os.name == "nt":
        return False

    logger.info("Certbot not found. Attempting automatic apt-get installation...")
    try:
        proc = await asyncio.create_subprocess_exec(
            "apt-get", "update", "-y",
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE
        )
        await proc.communicate()

        proc2 = await asyncio.create_subprocess_exec(
            "apt-get", "install", "-y", "certbot",
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE
        )
        await proc2.communicate()

        return is_certbot_installed()
    except Exception as e:
        logger.error(f"Failed to install certbot: {e}")
        return False


async def obtain_letsencrypt_certificate(domain: str, email: str = "") -> Tuple[bool, str]:
    """
    Obtains a 100% valid, globally trusted Let's Encrypt SSL certificate
    via webroot ACME challenge.
    """
    clean_domain = re.sub(r'^https?://', '', domain.strip()).split('/')[0].split(':')[0].strip().lower()

    if not clean_domain:
        return False, "Укажите доменное имя"

    # Cannot issue Let's Encrypt for IP or localhost
    try:
        ipaddress.ip_address(clean_domain)
        return False, "Let's Encrypt выпускает сертификаты только для доменов (не для прямых IP-адресов)"
    except ValueError:
        pass

    if clean_domain in ("localhost", "panel.local") or clean_domain.endswith(".local") or clean_domain.endswith(".internal"):
        return False, f"Домен '{clean_domain}' является локальным и не поддерживается Let's Encrypt"

    # 1. Check DNS resolution
    resolves, dns_info = await check_domain_dns_resolves(clean_domain)
    if not resolves:
        return False, (
            f"Домен '{clean_domain}' не отвечает в DNS. "
            "Убедитесь, что вы создали A-запись, направленную на публичный IP вашего сервера, и подождите обновления DNS."
        )

    # 2. Ensure ACME challenge directory exists
    try:
        acme_dir = ACME_WEBROOT_DIR / ".well-known" / "acme-challenge"
        acme_dir.mkdir(parents=True, exist_ok=True)
        if os.name != "nt":
            os.system(f"chmod -R 755 {ACME_WEBROOT_DIR}")
    except Exception as e:
        logger.warning(f"Error creating ACME webroot: {e}")

    # 3. Check / install certbot
    if not is_certbot_installed():
        installed = await ensure_certbot_installed()
        if not installed:
            return False, "Утилита 'certbot' не установлена на сервере. Установите её: apt-get install -y certbot"

    # 4. Prepare certbot command
    cmd = [
        "certbot", "certonly",
        "--webroot",
        "-w", str(ACME_WEBROOT_DIR),
        "-d", clean_domain,
        "--non-interactive",
        "--agree-tos",
        "--keep-until-expiring"
    ]

    if email and "@" in email:
        cmd.extend(["-m", email.strip()])
    else:
        cmd.append("--register-unsafely-without-email")

    logger.info(f"Running certbot for {clean_domain}: {' '.join(cmd)}")

    try:
        proc = await asyncio.create_subprocess_exec(
            *cmd,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE
        )
        stdout, stderr = await proc.communicate()
        out_str = stdout.decode("utf-8", errors="ignore")
        err_str = stderr.decode("utf-8", errors="ignore")

        if proc.returncode != 0:
            logger.error(f"Certbot error (code {proc.returncode}): {err_str} {out_str}")
            # Parse user-friendly error from certbot output
            clean_err = err_str.strip() or out_str.strip()
            if "Connection refused" in clean_err or "Timeout" in clean_err:
                clean_err = "Let's Encrypt не смог подключиться к порту 80 сервера. Убедитесь, что порт 80 открыт в фаерволе/хостинге."
            elif "DNS problem" in clean_err or "NXDOMAIN" in clean_err:
                clean_err = f"Ошибка DNS: сервер Let's Encrypt не видит A-запись для домена '{clean_domain}'."
            return False, f"Ошибка выпуска сертификата: {clean_err}"

        # 5. Locate issued certificates
        live_dir = Path(f"/etc/letsencrypt/live/{clean_domain}")
        fullchain = live_dir / "fullchain.pem"
        privkey = live_dir / "privkey.pem"

        if not fullchain.exists() or not privkey.exists():
            return False, f"Certbot завершился, но файлы сертификата в {live_dir} не найдены"

        # 6. Copy to panel certificate path
        PANEL_CERT_PATH.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(fullchain, PANEL_CERT_PATH)
        shutil.copy2(privkey, PANEL_KEY_PATH)

        try:
            PANEL_CERT_PATH.chmod(0o644)
            PANEL_KEY_PATH.chmod(0o644)
        except Exception:
            pass

        logger.info(f"Successfully installed Let's Encrypt certificate for {clean_domain}")
        return True, f"Доверенный сертификат Let's Encrypt для '{clean_domain}' успешно получен! Браузер теперь подтверждает защищенное соединение."

    except Exception as e:
        logger.exception("Certbot invocation error")
        return False, f"Системная ошибка при вызове certbot: {str(e)}"
