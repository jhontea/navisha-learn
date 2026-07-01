# Navisha Learn — Deployment Guide

## Prerequisites

- VPS dengan Docker, Docker Compose, Git, dan Nginx terinstall
- Domain `learn.navisha.cloud` pointing ke VPS (`103.139.193.21`)
- Database PostgreSQL (Neon) — sudah ada di `.env`
- Akun Google OAuth — sudah terkonfigurasi
- User `ahmadhafizh` punya akses `sudo`
- Git repo sudah di-set sebagai `origin` di local

## Struktur di VPS

```
/opt/navisha-learn/
├── backend/           # Go API server (Gin, port 9200)
│   ├── Dockerfile
│   └── cmd/server/
├── web/               # Next.js frontend (port 3000)
│   ├── Dockerfile
│   └── next.config.ts
├── notes/             # Chapter content (markdown)
├── scripts/
│   └── deploy.sh
├── docker-compose.yml
└── .env               # Secrets (tidak di git, perlu di-copy manual)
```

## Port Mapping

| Service   | Container | Host        | Conflict?                         |
|-----------|-----------|-------------|-----------------------------------|
| Frontend  | 3000      | 127.0.0.1:3050 | `navisha-prod-frontend` di 3000 |
| Backend   | 9200      | 127.0.0.1:9200 | -                                |

## Nginx Config

File: `/etc/nginx/sites-available/learn.navisha.cloud`

```nginx
server {
    listen 80;
    server_name learn.navisha.cloud;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name learn.navisha.cloud;

    ssl_certificate     /etc/letsencrypt/live/learn.navisha.cloud/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/learn.navisha.cloud/privkey.pem;

    # Proxy API langsung ke backend (tanpa lewat frontend)
    location /api/ {
        proxy_pass http://127.0.0.1:9200;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # Timeout panjang untuk LLM endpoint (max 300s)
        proxy_read_timeout 300s;
        proxy_send_timeout 300s;
    }

    # Frontend
    location / {
        proxy_pass http://127.0.0.1:3050;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Aktifkan:

```bash
sudo ln -s /etc/nginx/sites-available/learn.navisha.cloud /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

## Environment Variables

File `.env` di `/opt/navisha-learn/.env`:

```bash
# LLM (via DeepSeek)
LLM_PROVIDER=deepseek
DEEPSEEK_API_KEY=sk-xxx
DEEPSEEK_MODEL=deepseek-v4-flash

# Database (Neon)
DATABASE_URL=postgres://user:pass@host/db?sslmode=require

# OAuth
GOOGLE_CLIENT_ID=xxx.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-xxx
```

**File ini tidak di-commit ke git.** Copy manual:

```bash
scp .env ahmadhafizh@103.139.193.21:/opt/navisha-learn/.env
```

## Git Repo

Script deploy menggunakan git. Pastikan remote `origin` sudah benar:

```bash
git remote -v
# origin  https://github.com/<user>/navisha-learn.git (fetch)
# origin  https://github.com/<user>/navisha-learn.git (push)
```

Jika belum ada, ganti dengan repo yang sesuai di `scripts/deploy.sh`.

## Deployment

### Sekali tekan

```bash
./scripts/deploy.sh
```

Script akan:
1. `git push origin main` — upload code ke git
2. SSH ke VPS, `git pull` di `/opt/navisha-learn`
3. `docker compose up -d --build`

### Manual via SSH

```bash
# 1. Setup direktori (pertama kali)
ssh ahmadhafizh@103.139.193.21
sudo mkdir -p /opt/navisha-learn && sudo chown ahmadhafizh:ahmadhafizh /opt/navisha-learn

# 2. Clone
cd /opt/navisha-learn
git clone https://github.com/<user>/navisha-learn.git .

# 3. Copy .env
# (dari local: scp .env ahmadhafizh@103.139.193.21:/opt/navisha-learn/.env)

# 4. Build & run
docker compose -f docker-compose.yml --env-file .env up -d --build
```

### Update (pull + rebuild)

```bash
ssh ahmadhafizh@103.139.193.21
cd /opt/navisha-learn
git pull
docker compose -f docker-compose.yml --env-file .env up -d --build
```

## Logs

```bash
# Via SSH
ssh ahmadhafizh@103.139.193.21
docker logs navisha-learn-backend -f
docker logs navisha-learn-frontend -f

# Atau via Dozzle (browser): http://103.139.193.21:8888
```

## Troubleshooting

### Port conflict

Jika port 3050 sudah dipakai, ganti di `docker-compose.yml` lalu update port di nginx config.

### Database error

Cek koneksi Neon:
```bash
docker logs navisha-learn-backend | grep -i "database\|migrate\|error"
```

Pastikan `DATABASE_URL` di `.env` benar.

### LLM tidak merespon

```bash
docker logs navisha-learn-backend | grep -i "LLM\|error\|warn"
```

Pastikan `DEEPSEEK_API_KEY` valid.

### Auth tidak bekerja

- `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET` harus sesuai
- `GOOGLE_REDIRECT_URL=https://learn.navisha.cloud/api/v1/auth/google/callback`
- Authorized redirect URI di Google Cloud Console harus sama
- Nginx harus proxy `/api/` ke backend (bukan lewat frontend)
