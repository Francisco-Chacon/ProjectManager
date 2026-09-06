#!/bin/bash
# =============================================================================
# InverAI — Migrador SQL automático
# Ejecuta archivos .sql pendientes de prisma/migrations/ en orden numérico.
# Registra las ya aplicadas en la tabla _applied_migrations.
# =============================================================================
set -euo pipefail

MIGRATIONS_DIR="${MIGRATIONS_DIR:-/migrations}"
DATABASE_URL="${DATABASE_URL:?ERROR: DATABASE_URL no definida}"

# Extraer componentes de la URL
# formato: postgresql://user:pass@host:port/dbname
DB_USER=$(echo "$DATABASE_URL" | sed -n 's|.*://\([^:]*\):.*|\1|p')
DB_PASS=$(echo "$DATABASE_URL" | sed -n 's|.*://[^:]*:\([^@]*\)@.*|\1|p')
DB_HOST=$(echo "$DATABASE_URL" | sed -n 's|.*@\([^:]*\):.*|\1|p')
DB_PORT=$(echo "$DATABASE_URL" | sed -n 's|.*:\([0-9]*\)/.*|\1|p')
DB_NAME=$(echo "$DATABASE_URL" | sed -n 's|.*/\([^?]*\).*|\1|p')

export PGPASSWORD="$DB_PASS"
PSQL="psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d $DB_NAME -v ON_ERROR_STOP=1"

echo "=== InverAI Migration Runner ==="
echo "    Host: $DB_HOST:$DB_PORT/$DB_NAME"

# Crear tabla de tracking si no existe
$PSQL -q <<SQL
CREATE TABLE IF NOT EXISTS _applied_migrations (
  id         SERIAL PRIMARY KEY,
  filename   TEXT NOT NULL UNIQUE,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  checksum   TEXT
);
SQL

# Contar migraciones SQL (ignorar migration_lock.toml y otros no-SQL)
PENDING=0
APPLIED=0
FAILED=0

for file in $(ls "$MIGRATIONS_DIR"/*.sql 2>/dev/null | sort); do
  filename=$(basename "$file")

  # Verificar si ya fue aplicada
  already=$(echo "SELECT COUNT(*) FROM _applied_migrations WHERE filename = '$filename'" | $PSQL -t -A)

  if [ "$already" -gt 0 ]; then
    APPLIED=$((APPLIED + 1))
    continue
  fi

  echo "  → Aplicando: $filename"
  checksum=$(sha256sum "$file" | cut -d' ' -f1)

  if $PSQL -q -f "$file"; then
    echo "INSERT INTO _applied_migrations (filename, checksum) VALUES ('$filename', '$checksum')" | $PSQL -q
    echo "    ✓ OK"
    PENDING=$((PENDING + 1))
  else
    echo "    ✗ FALLÓ: $filename"
    FAILED=$((FAILED + 1))
    exit 1
  fi
done

echo ""
echo "=== Resultado ==="
echo "    Ya aplicadas: $APPLIED"
echo "    Nuevas:       $PENDING"
echo "    Fallidas:     $FAILED"
echo "================="
