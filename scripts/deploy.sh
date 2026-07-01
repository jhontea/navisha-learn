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
  echo "Copy from local: scp .env ahmadhafizh@103.139.193.21:$REMOTE_DIR/.env"
  exit 1
fi

echo "========================================="
echo "  Deploy Navisha Learn"
echo "========================================="

# ── Nginx config ──────────────────────────────────────────
echo "[1/3] Configuring nginx..."

sudo tee /etc/nginx/sites-available/$NGINX_SITE > /dev/null <<NGINX
server {
    listen 80;
    server_name $NGINX_SITE;
    return 301 https://\$host\$request_uri;
}

server {
    listen 443 ssl http2;
    server_name $NGINX_SITE;

    ssl_certificate     /etc/letsencrypt/live/$NGINX_SITE/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/$NGINX_SITE/privkey.pem;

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

# Enable site if not already enabled
if [ ! -L "/etc/nginx/sites-enabled/$NGINX_SITE" ]; then
  sudo ln -s "/etc/nginx/sites-available/$NGINX_SITE" "/etc/nginx/sites-enabled/"
fi

sudo nginx -t && sudo systemctl reload nginx
echo "  nginx configured."

# ── Docker compose ────────────────────────────────────────
echo "[2/3] Building and starting containers..."
docker compose -f docker-compose.yml --env-file .env up -d --build

echo "[3/3] Done!"
echo ""
echo "--- Container status ---"
docker compose -f docker-compose.yml ps

echo ""
echo "--- Backend logs (tail 5) ---"
docker logs navisha-learn-backend --tail 5 2>&1 || true
echo ""
echo "--- Frontend logs (tail 5) ---"
docker logs navisha-learn-frontend --tail 5 2>&1 || true
