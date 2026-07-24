#!/usr/bin/env bash
# =============================================================================
# InverAI — Deploy to production server
# =============================================================================
# Usage:
#   ./infra/scripts/deploy.sh              # Deploy using latest images
#   ./infra/scripts/deploy.sh v1.2.3       # Deploy specific version tag
#
# Prerequisites:
#   1. Set these env vars or create .env.prod:
#      - DEPLOY_HOST, DEPLOY_USER, DEPLOY_SSH_KEY
#      - DOMAIN, LETSENCRYPT_EMAIL
#      - All app secrets (SUPABASE_*, GITHUB_*, JWT_SECRET, etc.)
#   2. SSH access to the target server
#   3. Docker & Docker Compose on the target server
# =============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

TAG="${1:-latest}"
COMPOSE_DIR="$PROJECT_ROOT/infra/docker"

echo "[deploy] Deploying InverAI (tag: $TAG)..."

# ── 1. Validate prerequisites ─────────────────────────────────────────────
if [ ! -f "$PROJECT_ROOT/.env.prod" ]; then
  echo "[deploy] ERROR: .env.prod not found. Create it from .env.example"
  echo "  cp .env.example .env.prod && vi .env.prod"
  exit 1
fi

DEPLOY_HOST="${DEPLOY_HOST:?DEPLOY_HOST not set}"
DEPLOY_USER="${DEPLOY_USER:?DEPLOY_USER not set}"

# ── 2. Copy compose files to server ───────────────────────────────────────
echo "[deploy] Copying compose files to $DEPLOY_USER@$DEPLOY_HOST..."
rsync -avz --progress \
  "$COMPOSE_DIR/docker-compose.yml" \
  "$COMPOSE_DIR/docker-compose.prod.yml" \
  "$PROJECT_ROOT/.env.prod" \
  "$DEPLOY_USER@$DEPLOY_HOST:/opt/inverai/"

# ── 3. SSH and deploy ─────────────────────────────────────────────────────
echo "[deploy] Connecting to $DEPLOY_HOST..."
ssh "$DEPLOY_USER@$DEPLOY_HOST" << SSHCMD
  cd /opt/inverai

  echo "[server] Pulling images (tag: $TAG)..."
  docker compose \
    --env-file .env.prod \
    -f docker-compose.yml \
    -f docker-compose.prod.yml \
    pull

  echo "[server] Recreating services..."
  docker compose \
    --env-file .env.prod \
    -f docker-compose.yml \
    -f docker-compose.prod.yml \
    up -d --remove-orphans

  echo "[server] Pruning old images..."
  docker image prune -f

  echo "[server] Health check..."
  sleep 5
  curl -sf http://localhost:4000/health && echo " [OK]" || echo " [WARN] health check failed"
SSHCMD

echo "[deploy] Done!"
