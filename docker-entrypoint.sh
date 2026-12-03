#!/bin/sh
set -e
mkdir -p /var/log/nginx /var/www/certbot /app/data

# Bootstrap config; the panel renders the real one on startup and reloads nginx
cat > /etc/nginx/nginx.conf <<CONF
include /etc/nginx/modules-enabled/*.conf;
events {}
CONF
nginx

# Watchdog: bring nginx back if it ever dies
( while sleep 15; do kill -0 "$(cat /run/nginx.pid 2>/dev/null)" 2>/dev/null || nginx || true; done ) &

exec python run.py
