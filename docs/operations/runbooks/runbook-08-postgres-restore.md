# Runbook: Restauración de PostgreSQL

**Severidad:** Critical
**Propietario:** SRE / Database Engineering
**Tiempo de respuesta:** 15 minutos

## Síntomas
- Corrupción de datos: queries devuelven errores de integridad o datos inconsistentes.
- Pérdida de tablas: `ERROR: relation "X" does not exist`.
- Error de pgvector: índices vectoriales corruptos, queries de similitud fallan.
- `pg_dump` falla con errores de checksum o corrupción.
- Fallos en migraciones de Prisma: `P3006`, `P3018`, o errores de constraint violation.
- Aplicación reportando errores masivos de base de datos.

## Diagnóstico
1. Verificar integridad general de la base de datos:
   ```bash
   docker exec inverai-postgres pg_dump --schema-only -U inverai inverai > /tmp/schema_check.sql 2>&1
   # Si falla, hay corrupción estructural.
   ```

2. Verificar estado del cluster PostgreSQL:
   ```bash
   docker exec inverai-postgres psql -U inverai -d inverai -c "SELECT * FROM pg_stat_database WHERE datname = 'inverai';"
   ```

3. Verificar checksums de bloques (si está habilitado):
   ```bash
   docker exec inverai-postgres psql -U inverai -d inverai \
     -c "SELECT pg_verify_checksums();"
   # Solo disponible con el server detenido en modo single-user.
   ```

4. Identificar tablas corruptas:
   ```bash
   docker exec inverai-postgres psql -U inverai -d inverai <<'SQL'
   DO $$
   DECLARE
     rec record;
   BEGIN
     FOR rec IN SELECT tablename FROM pg_tables WHERE schemaname = 'public'
     LOOP
       BEGIN
         EXECUTE format('SELECT COUNT(*) FROM %I', rec.tablename);
       EXCEPTION WHEN OTHERS THEN
         RAISE NOTICE 'TABLE CORRUPT: % - %', rec.tablename, SQLERRM;
       END;
     END LOOP;
   END $$;
   SQL
   ```

5. Revisar logs de PostgreSQL:
   ```bash
   docker logs inverai-postgres --tail 500 2>&1 | grep -iE "error|corrupt|panic|fatal|checksum"
   ```

6. Verificar que los backups están disponibles y son recientes:
   ```bash
   # Backup local (si está configurado)
   ls -la /backups/postgres/inverai_*.dump
   # O verificar en Supabase dashboard → Database → Backups
   ```

## Mitigación inmediata
1. Activar read-only mode en la API para evitar más corrupción:
   ```bash
   curl -X POST http://localhost:4000/admin/system/readonly-mode \
     -H "Content-Type: application/json" \
     -H "Authorization: Bearer $ADMIN_JWT" \
     -d '{"enabled": true, "reason": "Database corruption detected — read-only mode"}'
   ```

2. Detener servicios que escriben en la base de datos:
   ```bash
   docker compose -f infra/docker/docker-compose.yml stop api-orchestrator hermes-agent
   ```

3. Crear un backup de emergencia (incluso si está corrupto, para forensics):
   ```bash
   docker exec inverai-postgres pg_dump -U inverai -d inverai -Fc -f /tmp/emergency_backup.dump
   docker cp inverai-postgres:/tmp/emergency_backup.dump /backups/emergency_$(date +%Y%m%d_%H%M%S).dump
   ```

4. Verificar espacio en disco (la corrupción puede deberse a disco lleno):
   ```bash
   docker exec inverai-postgres df -h /var/lib/postgresql/data
   ```

## Resolución
1. Restaurar desde el último backup limpio conocido:
   ```bash
   # Detener PostgreSQL
   docker compose -f infra/docker/docker-compose.yml stop postgres

   # Respaldar el volumen corrupto (para análisis forense)
   docker run --rm -v inverai_postgres_data:/data -v /backups:/backup alpine \
     tar czf /backup/corrupted_data_$(date +%Y%m%d_%H%M%S).tar.gz -C /data .

   # Limpiar el volumen
   docker volume rm inverai_postgres_data
   docker volume create inverai_postgres_data

   # Iniciar PostgreSQL limpio
   docker compose -f infra/docker/docker-compose.yml up -d postgres
   sleep 15  # Esperar a que esté healthy
   ```

2. Restaurar el backup:
   ```bash
   docker cp /backups/inverai_latest.dump inverai-postgres:/tmp/restore.dump
   docker exec inverai-postgres pg_restore \
     -U inverai \
     -d inverai \
     --clean \
     --if-exists \
     --no-owner \
     --no-privileges \
     -v /tmp/restore.dump 2>&1 | tee /tmp/pg_restore.log
   ```

3. Re-aplicar migraciones pendientes (si el backup es anterior a la última migración):
   ```bash
   pnpm db:migrate
   ```

4. Reconstruir extensiones necesarias (pgvector):
   ```bash
   docker exec inverai-postgres psql -U inverai -d inverai \
     -c "CREATE EXTENSION IF NOT EXISTS vector;"
   ```

5. Recargar datos desde las migraciones SQL explícitas (RLS, triggers, funciones):
   ```bash
   for migration in infra/database/prisma/migrations/*.sql; do
     echo "Applying $migration..."
     docker exec -i inverai-postgres psql -U inverai -d inverai < "$migration"
   done
   ```

6. Verificar y reparar las RLS policies post-restore:
   ```bash
   docker exec inverai-postgres psql -U inverai -d inverai <<'SQL'
   -- Verificar RLS habilitado en todas las tablas
   SELECT tablename, rowsecurity
   FROM pg_tables
   WHERE schemaname = 'public'
     AND tablename IN (
       'organizations', 'projects', 'tasks', 'conversations',
       'memories', 'documents', 'requirements', 'skills',
       'repositories', 'pull_requests', 'agent_runs'
     );

   -- Si alguna tiene rowsecurity = false, habilitar
   -- ALTER TABLE <table> ENABLE ROW LEVEL SECURITY;
   SQL
   ```

7. Reconstruir índices vectoriales de pgvector:
   ```bash
   docker exec inverai-postgres psql -U inverai -d inverai \
     -c "REINDEX DATABASE inverai;"
   ```

8. Re-iniciar servicios:
   ```bash
   docker compose -f infra/docker/docker-compose.yml up -d api-orchestrator hermes-agent
   ```

## Verificación
1. Verificar que todas las tablas existen y son accesibles:
   ```bash
   docker exec inverai-postgres psql -U inverai -d inverai \
     -c "SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY table_name;"
   ```

2. Verificar conteo de registros principales:
   ```sql
   SELECT 'organizations' as entity, COUNT(*) FROM organizations
   UNION ALL SELECT 'users', COUNT(*) FROM users
   UNION ALL SELECT 'projects', COUNT(*) FROM projects
   UNION ALL SELECT 'tasks', COUNT(*) FROM tasks
   UNION ALL SELECT 'memories', COUNT(*) FROM memories
   UNION ALL SELECT 'conversations', COUNT(*) FROM conversations;
   ```

3. Verificar RLS policies:
   ```bash
   docker exec inverai-postgres psql -U inverai -d inverai \
     -c "SELECT tablename, policyname FROM pg_policies WHERE schemaname = 'public' ORDER BY tablename;"
   ```

4. Verificar conectividad de la API:
   ```bash
   curl -s http://localhost:4000/health | jq .
   ```

5. Desactivar read-only mode:
   ```bash
   curl -X POST http://localhost:4000/admin/system/readonly-mode \
     -H "Content-Type: application/json" \
     -H "Authorization: Bearer $ADMIN_JWT" \
     -d '{"enabled": false}'
   ```

6. Ejecutar test suite de integración de base de datos:
   ```bash
   pnpm --filter @inverai/testing run test -- --testPathPattern="database|postgres"
   ```

## Prevención
- Configurar backups automáticos diarios con `pg_dump -Fc`.
- Retener backups por 30 días mínimo (7 diarios, 4 semanales, 3 mensuales).
- Probar restauración de backups mensualmente (fire drill).
- Habilitar WAL archiving para point-in-time recovery (PITR).
- Monitorear espacio en disco del volumen `inverai_postgres_data` (alerta al 80%).
- Configurar `pg_verify_checksums` en el init del cluster.
- Mantener documentación actualizada de esquema y migraciones en `infra/database/prisma/migrations/`.

## Escalamiento
- **15 min**: Si no se encuentra backup utilizable, escalar a SRE Lead.
- **30 min**: Si la restauración falla o los datos son inconsistentes, escalar a Database Engineering.
- **60 min**: Si no se puede restaurar servicio, declarar incidente mayor y notificar a stakeholders.
