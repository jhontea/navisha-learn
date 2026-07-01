#!/bin/bash
# ============================================================
# Navisha Learn - Deploy Script
# Jalanin di VPS setelah git pull:
#   cd /opt/navisha-learn
#   bash scripts/deploy.sh
# ============================================================
set -euo pipefail

REMOTE_DIR="/opt/navisha-learn"
NGINX_SITE="learn.navisha.cloud"

cd "$REMOTE_DIR"

# Cek .env
if [ ! -f ".env" ]; then
  echo "ERROR: .env not found at $REMOTE_DIR/.env"
  exit 1
fi

echo "========================================="
echo "  Deploy Navisha Learn"
echo "========================================="

# ── Nginx config ──────────────────────────────────────────
echo "[1/4] Configuring nginx..."

# Hapus semua default site biar tidak override
sudo rm -f /etc/nginx/sites-enabled/default /etc/nginx/sites-enabled/000-default
# Hapus conf.d default yang mungkin ada
sudo rm -f /etc/nginx/conf.d/default.conf

sudo tee /etc/nginx/sites-available/$NGINX_SITE > /dev/null <<NGINX
server {
    listen 80 default_server;
    server_name $NGINX_SITE;

    location /api/ {
        proxy_pass http://127.0.0.1:9200;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 300s;
        proxy_send_timeout 300s;
    }

    location / {
        proxy_pass http://127.0.0.1:3050;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
}
NGINX

if [ ! -L "/etc/nginx/sites-enabled/$NGINX_SITE" ]; then
  sudo ln -s "/etc/nginx/sites-available/$NGINX_SITE" "/etc/nginx/sites-enabled/"
fi

sudo nginx -t && sudo systemctl reload nginx
echo "  nginx OK"

# ── Build images satu per satu (biar tidak rebutan CPU/RAM) ──
echo "[2/4] Building backend image..."
docker compose -f docker-compose.yml build backend

echo "[3/4] Building frontend image..."
docker compose -f docker-compose.yml build frontend

# ── Start containers (force recreate biar pakai image baru) ──
echo "[4/4] Starting containers..."
docker compose -f docker-compose.yml --env-file .env up -d --force-recreate

echo ""
echo "--- Container status ---"
docker compose -f docker-compose.yml ps

echo ""
echo "--- Backend logs (tail 5) ---"
docker logs navisha-learn-backend --tail 5 2>&1 || true
echo ""
echo "--- Frontend logs (tail 5) ---"
docker logs navisha-learn-frontend --tail 5 2>&1 || true

# ── SSL via Certbot ──────────────────────────────────────
if [ ! -f "/etc/letsencrypt/live/$NGINX_SITE/fullchain.pem" ]; then
  echo ""
  echo "========================================="
  echo "  SSL cert not found. Run certbot:"
  echo "    sudo certbot --nginx -d $NGINX_SITE"
  echo "========================================="
fi
