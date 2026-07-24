#!/bin/bash
# ═══════════════════════════════════════════════════════════════════════════
# InverAI — Prisma Migration Runner
# ═══════════════════════════════════════════════════════════════════════════
# Uso en init container de Docker o CI:
#   docker compose run --rm api-migrate
#
# Requiere DATABASE_URL en el entorno.
# ═══════════════════════════════════════════════════════════════════════════
set -euo pipefail

echo "=== InverAI Migration Runner ==="
echo "Environment: ${NODE_ENV:-development}"

if [ -z "${DATABASE_URL:-}" ]; then
  echo "ERROR: DATABASE_URL no está definida"
  exit 1
fi

echo "Generating Prisma client..."
npx prisma generate --schema=infra/database/prisma/schema.prisma

echo "Running pending migrations..."
npx prisma migrate deploy --schema=infra/database/prisma/schema.prisma

echo "=== Migrations completed successfully ==="
