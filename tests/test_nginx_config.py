import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
from app.nginx_manager import generate_nginx_config
from app.main import StreamSettingsRequest

node = [{"id": 1, "domain": "a.com", "upstream_host": "1.2.3.4", "port": 443}]
c = generate_nginx_config(node, {"enabled": False})
assert "listen 443 so_keepalive=on;" in c and "default reject_backend;" in c and "limit_conn" not in c

c = generate_nginx_config(node, {"enabled": False}, {
    "listen_port": 8443, "limit_conn": 20, "proxy_protocol": True, "reuseport": True,
    "default_action": "upstream", "default_upstream": "10.0.0.1:8443", "access_log": False})
for want in ["listen 8443 reuseport so_keepalive=on;", "limit_conn perip 20;", "proxy_protocol on;",
             "default fallback_backend;", "server 10.0.0.1:8443;", "access_log off;", "zone=perip:10m;"]:
    assert want in c, want

for bad in ["x;}", "a.com:443; include /etc/x", "a b:1", "host"]:
    try:
        StreamSettingsRequest(default_upstream=bad)
        raise AssertionError(f"accepted {bad!r}")
    except ValueError:
        pass
StreamSettingsRequest(default_upstream="[::1]:443")
print("nginx config ok")
