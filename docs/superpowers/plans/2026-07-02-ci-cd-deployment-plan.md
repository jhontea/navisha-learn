# CI/CD Deployment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build Docker images di GitHub Actions (bukan di VPS), push ke GHCR, VPS hanya pull & restart.

**Architecture:** Push ke `main` trigger 3 job paralel — backend-build & frontend-build (paralel) build image & push ke GHCR, deploy (sequential) SSH ke VPS & `docker compose pull && docker compose up -d`.

**Tech Stack:** GitHub Actions, GHCR, Docker Compose, appleboy/ssh-action

## Global Constraints

- Trigger push ke branch `main` saja
- Image tag: `latest` (cukup untuk saat ini)
- Image naming: `ghcr.io/jhontea/navisha-learn-{backend,frontend}:latest`
- Field `build:` di docker-compose.yml **tetap dipertahankan** untuk development lokal
- Tidak perlu ubah Dockerfile, kode aplikasi, atau nginx

---

### Task 1: Modify docker-compose.yml — tambah image field

**Files:**
- Modify: `docker-compose.yml`

**Produces:** docker-compose.yml dengan field `image:` di kedua service, VPS bisa `docker compose pull`

- [ ] **Edit docker-compose.yml**

Tambah `image:` di service `backend`:

```yaml
services:
  backend:
    image: ghcr.io/jhontea/navisha-learn-backend:latest
    build:
      context: ./backend
      dockerfile: Dockerfile
    ...
```

Tambah `image:` di service `frontend`:

```yaml
  frontend:
    image: ghcr.io/jhontea/navisha-learn-frontend:latest
    build:
      context: ./web
      dockerfile: Dockerfile
      args:
        NEXT_PUBLIC_API_BASE: https://learn.navisha.cloud
    ...
```

Sisanya tidak berubah.

- [ ] **Verify local docker compose masih jalan**

```bash
docker compose config
```

Expected: output tanpa error, field `image:` dan `build:` muncul untuk kedua service.

- [ ] **Commit**

```bash
git add docker-compose.yml
git commit -m "feat: add GHCR image field for CI/CD pull"
```

---

### Task 2: Create GitHub Actions workflow

**Files:**
- Create: `.github/workflows/deploy.yml`

**Consumes:** Image names dari Task 1

**Produces:** Workflow yang build & push image ke GHCR, lalu SSH deploy ke VPS

- [ ] **Create `.github/workflows/deploy.yml`**

```yaml
name: Deploy

on:
  push:
    branches: [main]

env:
  REGISTRY: ghcr.io
  BACKEND_IMAGE: ghcr.io/jhontea/navisha-learn-backend
  FRONTEND_IMAGE: ghcr.io/jhontea/navisha-learn-frontend

jobs:
  backend-build:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      packages: write
    steps:
      - uses: actions/checkout@v4
      - uses: docker/setup-buildx-action@v3
      - uses: docker/login-action@v3
        with:
          registry: ${{ env.REGISTRY }}
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - uses: docker/build-push-action@v6
        with:
          context: ./backend
          push: true
          tags: ${{ env.BACKEND_IMAGE }}:latest

  frontend-build:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      packages: write
    steps:
      - uses: actions/checkout@v4
      - uses: docker/setup-buildx-action@v3
      - uses: docker/login-action@v3
        with:
          registry: ${{ env.REGISTRY }}
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - uses: docker/build-push-action@v6
        with:
          context: ./web
          push: true
          tags: ${{ env.FRONTEND_IMAGE }}:latest
          build-args: NEXT_PUBLIC_API_BASE=https://learn.navisha.cloud

  deploy:
    needs: [backend-build, frontend-build]
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: SSH deploy to VPS
        uses: appleboy/ssh-action@v1.2.0
        with:
          host: ${{ secrets.DEPLOY_HOST }}
          username: ${{ secrets.DEPLOY_USER }}
          key: ${{ secrets.DEPLOY_KEY }}
          script: |
            cd /opt/navisha-learn
            git pull
            docker compose pull
            docker compose up -d --force-recreate
            docker image prune -f
```

- [ ] **Commit**

```bash
mkdir -p .github/workflows
git add .github/workflows/deploy.yml
git commit -m "feat: add CI/CD workflow build & deploy via GHCR"
```

---

### Task 3: Initial setup di VPS

**Files:** No file changes — SSH ke VPS sekali untuk setup

**Consumes:** Task 1 & 2 sudah di-merge ke main

- [ ] **SSH ke VPS dan update compose file**

```bash
ssh <deploy-user>@103.139.193.21
cd /opt/navisha-learn
git pull
```

- [ ] **Buat image GHCR public agar bisa pull tanpa auth**

Buka `https://github.com/jhontea/navisha-learn/pkgs/container/navisha-learn-backend` dan `navisha-learn-frontend`, ubah visibility ke **public**.

Atau via CLI:
```bash
gh api -X PATCH /user/packages/container/navisha-learn-backend -F visibility=public
gh api -X PATCH /user/packages/container/navisha-learn-frontend -F visibility=public
```

- [ ] **Test pull & deploy manual**

```bash
docker compose pull
docker compose up -d --force-recreate
docker image prune -f
```

Expected: container restart tanpa rebuild.

---

## Post-deployment verification

1. Push commit ke `main` → buka Actions tab di GitHub → lihat 3 job hijau
2. SSH ke VPS → `docker compose ps` → container running dengan image baru
3. Buka `https://learn.navisha.cloud/` — website masih jalan normal
