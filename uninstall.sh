#!/bin/bash
# Полное удаление Nginx Relay с сервера: контейнер, образ, логи, ноды, сертификаты, бекапы и эта папка.
# Docker и правила фаервола остаются.
set -e

if [ "$EUID" -ne 0 ]; then
  echo "[-] Запустите от root: sudo bash uninstall.sh"
  exit 1
fi

DIR="$(cd "$(dirname "$0")" && pwd)"
if [ "$DIR" = "/" ] || [ ! -f "$DIR/docker-compose.yml" ]; then
  echo "[-] $DIR не похожа на папку панели"
  exit 1
fi
rm -f "$DIR/data/.uninstall"

if [ "$1" != "--yes" ]; then
  read -rp "Удалить панель, ноды, сертификаты и бекапы из $DIR? [y/N] " answer
  [ "$answer" = "y" ] || exit 1
fi

echo "[+] Останавливаю и удаляю контейнер, образ и логи..."
cd "$DIR"
docker compose down -v --rmi all --remove-orphans || docker rm -f nginx-relayer || true

if [ -f /etc/systemd/system/nginx-relayer-uninstall.path ]; then
  systemctl disable --now nginx-relayer-uninstall.path || true
  rm -f /etc/systemd/system/nginx-relayer-uninstall.path /etc/systemd/system/nginx-relayer-uninstall.service
  systemctl daemon-reload || true
fi

cd /
rm -rf "$DIR"
echo "[+] Nginx Relay удалён"
