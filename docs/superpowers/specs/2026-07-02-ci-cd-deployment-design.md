# CI/CD Deployment — Navisha Learn

**Date:** 2026-07-02
**Status:** Approved

## Problem

Build Docker image (Go compilation + npm install + Next.js build) di VPS menghabiskan resource CPU/RAM yang besar, mengganggu performa container production yang sedang berjalan.

## Solution

Pindahkan proses build image ke GitHub Actions. VPS hanya perlu pull image yang sudah jadi dan restart container.

## Components

### 1. GitHub Actions Workflow (`.github/workflows/deploy.yml`)

Trigger: push ke branch `main`

Jobs:
- **`backend-build`** — Build Go backend & push ke GHCR
- **`frontend-build`** — Build Next.js frontend & push ke GHCR
- **`deploy`** — SSH ke VPS, pull image, restart container (depend on kedua build job)

### 2. Container Registry — GHCR

Image naming:
- `ghcr.io/jhontea/navisha-learn-backend:latest`
- `ghcr.io/jhontea/navisha-learn-frontend:latest`

Login via built-in `GITHUB_TOKEN` — tidak perlu credential tambahan.

### 3. Modified `docker-compose.yml`

Tambah field `image:` pada kedua service agar VPS bisa `docker compose pull` tanpa perlu build ulang. Field `build:` tetap dipertahankan untuk development lokal.

### 4. VPS Deploy (via SSH)

```bash
cd /opt/navisha-learn
git pull                                    # sync latest compose file
docker compose pull                         # tarik image baru dari GHCR
docker compose up -d --force-recreate       # restart containers
```

## Architecture

```
┌──────────────┐     ┌──────────────────┐     ┌─────────────────────┐
│  Push main   │────▶│  GitHub Actions  │────▶│  GHCR (registry)    │
└──────────────┘     │  - backend-build  │     └──────────┬──────────┘
                     │  - frontend-build │                │
                     │  - deploy (SSH)   │                ▼
                     └────────┬─────────┘     ┌─────────────────────┐
                              │               │  VPS                │
                              └───────────────│  docker compose pull│
                                               │  docker compose up  │
                                               └─────────────────────┘
```

## Files Changed

| File | Action |
|------|--------|
| `.github/workflows/deploy.yml` | **New** — workflow definition |
| `docker-compose.yml` | **Modify** — add `image:` field to services |

## Secrets Required

| Secret | Source | Used In |
|--------|--------|---------|
| `DEPLOY_HOST` | Existing | SSH deploy |
| `DEPLOY_USER` | Existing | SSH deploy |
| `DEPLOY_KEY` | Existing (SSH private key) | SSH deploy |

`GITHUB_TOKEN` — built-in, tidak perlu setup.
