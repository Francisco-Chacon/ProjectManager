#!/usr/bin/env bash
set -euo pipefail

# =============================================================================
# InverAI — Restore (PostgreSQL + MinIO)
# Uso: ./infra/scripts/restore.sh <backup-dir> <timestamp>
# Ej:  ./infra/scripts/restore.sh ./backups 20260722_120000
# =============================================================================

if [ $# -lt 2 ]; then
  echo "Uso: $0 <backup-dir> <timestamp>"
  echo "Ej:  $0 ./backups 20260722_120000"
  exit 1
fi

BACKUP_DIR="$1"
TIMESTAMP="$2"
COMPOSE_DIR="infra/docker"

# ── PostgreSQL ──────────────────────────────────────────────────────────────
PG_CONTAINER="inverai-postgres"
PG_USER="${POSTGRES_USER:-inverai}"
PG_DB="${POSTGRES_DB:-inverai}"
PG_FILE="$BACKUP_DIR/postgres_${TIMESTAMP}.sql.gz"

if [ -f "$PG_FILE" ]; then
  echo "[restore] Restoring PostgreSQL from $PG_FILE"
  echo "[restore]   WARNING: This will DROP and recreate the database."

  gunzip -c "$PG_FILE" | docker exec -i "$PG_CONTAINER" psql -U "$PG_USER" -d "$PG_DB"
  echo "[restore] PostgreSQL restore complete."
else
  echo "[restore] PostgreSQL backup not found: $PG_FILE"
fi

# ── MinIO ───────────────────────────────────────────────────────────────────
MINIO_CONTAINER="inverai-minio"
MINIO_ALIAS="inverai-minio"
MINIO_USER="${MINIO_ROOT_USER:-minioadmin}"
MINIO_PASS="${MINIO_ROOT_PASSWORD:-minioadmin}"
MINIO_FILE="$BACKUP_DIR/minio_${TIMESTAMP}.tar.gz"

if [ -f "$MINIO_FILE" ]; then
  echo "[restore] Restoring MinIO from $MINIO_FILE"

  TMP_RESTORE=$(mktemp -d)
  tar xzf "$MINIO_FILE" -C "$TMP_RESTORE"

  docker exec "$MINIO_CONTAINER" sh -c \
    "mc alias set $MINIO_ALIAS http://localhost:9000 $MINIO_USER $MINIO_PASS 2>/dev/null"

  for BUCKET_DIR in "$TMP_RESTORE"/*/; do
    BUCKET=$(basename "$BUCKET_DIR")
    echo "[restore]   Restoring bucket: $BUCKET"

    docker cp "$BUCKET_DIR" "$MINIO_CONTAINER:/tmp/minio-restore/$BUCKET" 2>/dev/null || true
    docker exec "$MINIO_CONTAINER" sh -c \
      "mc mb --ignore-existing $MINIO_ALIAS/$BUCKET 2>/dev/null; \
       mc mirror /tmp/minio-restore/$BUCKET $MINIO_ALIAS/$BUCKET 2>/dev/null" || true
  done

  docker exec "$MINIO_CONTAINER" rm -rf /tmp/minio-restore 2>/dev/null || true
  rm -rf "$TMP_RESTORE"
  echo "[restore] MinIO restore complete."
else
  echo "[restore] MinIO backup not found: $MINIO_FILE"
fi

echo "[restore] Done."
