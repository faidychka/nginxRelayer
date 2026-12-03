import os
import shutil
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

# Security & Authentication
ADMIN_USER = os.getenv("ADMIN_USER", "admin")
ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "admin123")
SECRET_KEY = os.getenv("SECRET_KEY", "super-secret-key-change-in-prod-12345")
SESSION_COOKIE_NAME = "session_token"
SESSION_MAX_AGE = 30 * 86400  # refreshed on activity, see main.refresh_session

# Database
DB_PATH = Path(os.getenv("DB_PATH", str(BASE_DIR / "data" / "relay.db")))
DB_PATH.parent.mkdir(parents=True, exist_ok=True)

# SSL Certificates for Panel Domain
SSL_DIR = Path(os.getenv("SSL_DIR", str(BASE_DIR / "data" / "ssl")))
SSL_DIR.mkdir(parents=True, exist_ok=True)
PANEL_CERT_PATH = SSL_DIR / "panel.crt"
PANEL_KEY_PATH = SSL_DIR / "panel.key"

# Nginx Configuration
# On production Debian/Ubuntu, default is /etc/nginx/nginx.conf
NGINX_CONF_PATH = Path(os.getenv("NGINX_CONF_PATH", "/etc/nginx/nginx.conf"))
NGINX_LOG_PATH = Path(os.getenv("NGINX_LOG_PATH", "/var/log/nginx/stream_access.log"))
NGINX_BIN = os.getenv("NGINX_BIN", shutil.which("nginx") or "nginx")

# Fallback / Development mode detection
# If NGINX_CONF_PATH directory does not exist or nginx binary is missing, we can run in safe simulation mode
IS_NGINX_AVAILABLE = bool(shutil.which(NGINX_BIN)) and os.name != "nt"

# Stream log is truncated by the panel after it is fully parsed and exceeds this size
LOG_MAX_BYTES = int(os.getenv("LOG_MAX_MB", "50")) * 1024 * 1024

# Monitoring intervals (seconds)
MONITOR_INTERVAL = float(os.getenv("MONITOR_INTERVAL", "2.0"))

# Web Server
APP_HOST = os.getenv("APP_HOST", "0.0.0.0")
APP_PORT = int(os.getenv("APP_PORT", "8000"))
