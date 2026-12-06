#!/bin/bash
# Установка Nginx SNI Relay Panel через Docker Compose (Debian / Ubuntu)
set -e

if [ "$EUID" -ne 0 ]; then
  echo "[-] Запустите от root: sudo ./install.sh"
  exit 1
fi

cd "$(dirname "$0")"

if ! command -v docker >/dev/null 2>&1; then
  echo "[+] Установка Docker..."
  curl -fsSL https://get.docker.com | sh
fi

# Системный nginx занимает 443/80 — контейнер управляет своим
if systemctl is-active --quiet nginx 2>/dev/null; then
  echo "[+] Останавливаю системный nginx (порты 80/443 нужны контейнеру)..."
  systemctl disable --now nginx
fi

if [ ! -f .env ]; then
  echo "[+] Генерация .env..."
  GEN_PASSWORD=$(openssl rand -base64 18 | tr -dc A-Za-z0-9 | head -c 16)
  GEN_SECRET=$(openssl rand -hex 24)
  sed -e "s/^ADMIN_PASSWORD=.*/ADMIN_PASSWORD=${GEN_PASSWORD}/" \
      -e "s/^SECRET_KEY=.*/SECRET_KEY=${GEN_SECRET}/" .env.example > .env
  echo "[!] Логин: admin  Пароль: ${GEN_PASSWORD}  (сохранено в .env)"
fi

mkdir -p data

# Удаление из панели: панель создаёт data/.uninstall, systemd на хосте запускает uninstall.sh
if command -v systemctl >/dev/null 2>&1; then
  DIR="$(pwd)"
  rm -f data/.uninstall
  cat > /etc/systemd/system/nginx-relayer-uninstall.service <<UNIT
[Unit]
Description=Nginx Relay: удаление по запросу из панели

[Service]
Type=oneshot
ExecStart=/bin/bash ${DIR}/uninstall.sh --yes
UNIT
  cat > /etc/systemd/system/nginx-relayer-uninstall.path <<UNIT
[Unit]
Description=Nginx Relay: ждёт запроса на удаление из панели

[Path]
PathExists=${DIR}/data/.uninstall

[Install]
WantedBy=multi-user.target
UNIT
  systemctl daemon-reload
  systemctl enable --now nginx-relayer-uninstall.path
fi
docker compose up -d --build

PORT=$(grep -E '^APP_PORT=' .env | cut -d= -f2)
IP=$(curl -s4 --max-time 3 ifconfig.me || hostname -I | awk '{print $1}')
echo "[+] Готово: http://${IP}:${PORT:-8000}"
