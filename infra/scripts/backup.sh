#!/usr/bin/env bash
set -euo pipefail

# =============================================================================
# InverAI — Backup (PostgreSQL + MinIO)
# Uso: ./infra/scripts/backup.sh [output-dir]
# Requiere: docker compose running (infra/docker/)
#
# Programación (cron del host):
#   0 */6 * * * /path/to/infra/scripts/backup.sh /path/to/backups
#
# Retención recomendada:
#   - Diarios: 14 días
#   - Semanales: 2 meses
#   - Mensuales: 12 meses
# Usar logrotate o script externo para gestionar rotación.
# =============================================================================

OUTPUT_DIR="${1:-./backups}"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
COMPOSE_DIR="infra/docker"

mkdir -p "$OUTPUT_DIR"

echo "[backup] Starting backup to $OUTPUT_DIR at $TIMESTAMP"

# ── PostgreSQL ──────────────────────────────────────────────────────────────
PG_CONTAINER="inverai-postgres"
PG_USER="${POSTGRES_USER:-inverai}"
PG_DB="${POSTGRES_DB:-inverai}"
PG_BACKUP="$OUTPUT_DIR/postgres_${TIMESTAMP}.sql.gz"

if docker ps --format '{{.Names}}' | grep -q "^${PG_CONTAINER}$"; then
  echo "[backup] Dumping PostgreSQL → $PG_BACKUP"
  docker exec "$PG_CONTAINER" pg_dump -U "$PG_USER" -d "$PG_DB" --no-owner --no-acl \
    | gzip > "$PG_BACKUP"
  echo "[backup] PostgreSQL dump: $(du -h "$PG_BACKUP" | cut -f1)"
else
  echo "[backup] WARNING: PostgreSQL container '$PG_CONTAINER' not running. Skipping."
fi

# ── MinIO ───────────────────────────────────────────────────────────────────
MINIO_CONTAINER="inverai-minio"
MINIO_ALIAS="inverai-minio"
MINIO_USER="${MINIO_ROOT_USER:-minioadmin}"
MINIO_PASS="${MINIO_ROOT_PASSWORD:-minioadmin}"
MINIO_BACKUP="$OUTPUT_DIR/minio_${TIMESTAMP}"

if docker ps --format '{{.Names}}' | grep -q "^${MINIO_CONTAINER}$"; then
  echo "[backup] Backing up MinIO buckets → $MINIO_BACKUP"
  mkdir -p "$MINIO_BACKUP"

  docker exec "$MINIO_CONTAINER" sh -c \
    "mc alias set $MINIO_ALIAS http://localhost:9000 $MINIO_USER $MINIO_PASS 2>/dev/null"

  BUCKETS=$(docker exec "$MINIO_CONTAINER" sh -c \
    "mc ls $MINIO_ALIAS 2>/dev/null | awk '{print \$NF}'" 2>/dev/null || echo "")

  for BUCKET in $BUCKETS; do
    echo "[backup]   Bucket: $BUCKET"
    docker exec "$MINIO_CONTAINER" sh -c \
      "mc mirror $MINIO_ALIAS/$BUCKET /tmp/minio-backup/$BUCKET 2>/dev/null" || true
  done

  docker cp "$MINIO_CONTAINER:/tmp/minio-backup" "$MINIO_BACKUP" 2>/dev/null || true
  docker exec "$MINIO_CONTAINER" rm -rf /tmp/minio-backup 2>/dev/null || true

  tar czf "${MINIO_BACKUP}.tar.gz" -C "$OUTPUT_DIR" "minio_${TIMESTAMP}" 2>/dev/null || true
  rm -rf "$MINIO_BACKUP" 2>/dev/null || true

  if [ -f "${MINIO_BACKUP}.tar.gz" ]; then
    echo "[backup] MinIO backup: $(du -h "${MINIO_BACKUP}.tar.gz" | cut -f1)"
  fi
else
  echo "[backup] WARNING: MinIO container '$MINIO_CONTAINER' not running. Skipping."
fi

# ── Summary ─────────────────────────────────────────────────────────────────
echo "[backup] Done. Backup directory: $OUTPUT_DIR"
ls -lh "$OUTPUT_DIR" 2>/dev/null | grep "_${TIMESTAMP}"
