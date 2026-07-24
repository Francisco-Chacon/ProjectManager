# Runbook: Fuga potencial de datos

**Severidad:** Critical
**Propietario:** Security / Platform Engineering
**Tiempo de respuesta:** 5 minutos

## Síntomas
- Usuario de la Organización A puede ver datos (proyectos, tareas, conversaciones, memorias) de la Organización B.
- Respuestas de API incluyen `organizationId` que no coincide con el usuario autenticado.
- Alertas de `audit_events` con patrón de cross-org access.
- Un usuario reporta ver información que no debería en su dashboard.
- Logs muestran queries sin filtro `organization_id` o con `organizationId` incorrecto.

## Diagnóstico
1. Revisar audit_events por acceso cross-org sospechoso:
   ```sql
   SELECT
     ae.id,
     ae.organization_id,
     ae.user_id,
     ae.action,
     ae.resource_type,
     ae.resource_id,
     ae.metadata,
     ae.ip_address,
     ae.created_at
   FROM audit_events ae
   JOIN memberships m ON ae.user_id = m.user_id
   WHERE ae.organization_id != m.organization_id
   ORDER BY ae.created_at DESC
   LIMIT 50;
   ```

2. Verificar si un usuario específico accedió a datos de otra organización:
   ```sql
   SELECT *
   FROM audit_events
   WHERE user_id = '<USER_ID>'
     AND organization_id NOT IN (
       SELECT organization_id FROM memberships WHERE user_id = '<USER_ID>'
     )
   ORDER BY created_at DESC
   LIMIT 20;
   ```

3. Verificar las RLS policies actuales:
   ```sql
   SELECT schemaname, tablename, policies
   FROM pg_policies
   WHERE schemaname = 'public'
   ORDER BY tablename;
   ```

4. Probar acceso cross-org manualmente (simular con JWT de otra org):
   ```bash
   # Obtener token de usuario de Org A
   TOKEN_A=$(curl -s -X POST http://localhost:4000/auth/login \
     -H "Content-Type: application/json" \
     -d '{"email":"user-a@example.com","password":"test"}' | jq -r '.accessToken')

   # Intentar acceder a recursos de Org B
   curl -s http://localhost:4000/projects \
     -H "Authorization: Bearer $TOKEN_A" | jq '.[] | select(.organizationId != "org-a-id")'
   ```
   Si devuelve proyectos de otra organización, hay fuga.

5. Revisar el `OrgContextMiddleware` está inyectando correctamente el `organizationId`:
   ```bash
   docker logs inverai-api-orchestrator --tail 200 2>&1 | grep -i "org-context\|organizationId\|cross-org"
   ```

## Mitigación inmediata
1. Deshabilitar el usuario afectado (si es un atacante o cuenta comprometida):
   ```bash
   curl -X POST http://localhost:4000/admin/users/<USER_ID>/disable \
     -H "Content-Type: application/json" \
     -H "Authorization: Bearer $ADMIN_JWT" \
     -d '{"reason": "Security incident: potential data leak investigation"}'
   ```

2. Revocar todos los tokens activos del usuario:
   ```bash
   curl -X POST http://localhost:4000/admin/users/<USER_ID>/revoke-tokens \
     -H "Authorization: Bearer $ADMIN_JWT"
   ```

3. Activar modo read-only en la API para contener la fuga mientras se investiga:
   ```bash
   curl -X POST http://localhost:4000/admin/system/readonly-mode \
     -H "Content-Type: application/json" \
     -H "Authorization: Bearer $ADMIN_JWT" \
     -d '{"enabled": true, "reason": "Data leak investigation"}'
   ```

4. Invalidar todas las sesiones activas:
   ```bash
   docker exec inverai-redis redis-cli --scan --pattern "session:*" | xargs -r docker exec -i inverai-redis redis-cli DEL
   ```

## Resolución
1. Identificar la causa raíz — verificar queries en el código que no filtran por `organizationId`:
   ```bash
   grep -rn "findMany\|findFirst\|findUnique" apps/api-orchestrator/src/modules/ | \
     grep -v "organizationId"
   ```
   Cada query Prisma DEBE incluir `organizationId` en el `where`.

2. Reparar las RLS policies de PostgreSQL si están mal configuradas:
   ```sql
   -- Verificar que cada tabla tiene RLS habilitado
   SELECT tablename, rowsecurity
   FROM pg_tables
   WHERE schemaname = 'public' AND tablename IN (
     'organizations', 'projects', 'tasks', 'conversations',
     'memories', 'documents', 'requirements'
   );

   -- Si alguna tiene rowsecurity = false, habilitar:
   ALTER TABLE <table_name> ENABLE ROW LEVEL SECURITY;

   -- Revisar y recrear la policy de isolation:
   DROP POLICY IF EXISTS org_isolation ON <table_name>;

   CREATE POLICY org_isolation ON <table_name>
     FOR ALL
     USING (organization_id = current_setting('app.current_organization_id')::uuid);
   ```

3. Verificar isolation en TODAS las tablas operativas:
   ```sql
   -- Para cada tabla que requiere isolation, verificar que la policy existe
   DO $$
   DECLARE
     t text;
   BEGIN
     FOR t IN
       SELECT tablename FROM pg_tables
       WHERE schemaname = 'public'
         AND tablename IN (
           SELECT table_name FROM information_schema.columns
           WHERE column_name = 'organization_id'
         )
     LOOP
       IF NOT EXISTS (
         SELECT 1 FROM pg_policies
         WHERE tablename = t AND policyname = 'org_isolation'
       ) THEN
         RAISE NOTICE 'MISSING RLS POLICY on %', t;
       END IF;
     END LOOP;
   END $$;
   ```

4. Actualizar el `OrgContextMiddleware` (`apps/api-orchestrator/src/common/middleware/org-context.middleware.ts`) para reforzar el isolation:
   - Validar que el JWT contiene `organizationId`.
   - Setear `app.current_organization_id` en PostgreSQL para cada request.
   - Nunca confiar en `organizationId` enviado por el cliente.

5. Agregar tests de cross-org access si no existen:
   ```bash
   pnpm --filter @inverai/testing run test -- cross-org
   ```

## Verificación
1. Ejecutar tests de cross-org access:
   ```bash
   pnpm test -- --testPathPattern="cross-org|isolation|rls"
   ```

2. Verificar manualmente que un usuario no puede ver datos de otra org:
   ```bash
   # Usar el script de diagnóstico del paso Diagnóstico nuevamente
   ```

3. Verificar RLS policies en producción/staging:
   ```bash
   docker exec inverai-postgres psql -U inverai -d inverai \
     -c "SELECT tablename, policyname, cmd, qual FROM pg_policies WHERE schemaname = 'public' ORDER BY tablename;"
   ```

4. Revisar audit_events después de la corrección — no deben aparecer nuevos eventos cross-org.

5. Desactivar read-only mode:
   ```bash
   curl -X POST http://localhost:4000/admin/system/readonly-mode \
     -H "Content-Type: application/json" \
     -H "Authorization: Bearer $ADMIN_JWT" \
     -d '{"enabled": false}'
   ```

## Prevención
- Ejecutar tests de cross-org access en CI antes de cada deploy.
- Revisión de código obligatoria: toda query Prisma debe incluir `organizationId` en `where`.
- Implementar un linter custom que detecte queries sin filtro de organización.
- Auditoría proactiva semanal: revisar `audit_events` con patrón cross-org.
- Documentar todas las políticas RLS en `docs/security/permissions-matrix.md`.
- Capacitar al equipo: nunca confiar en `organizationId` del request body — siempre del JWT.

## Escalamiento
- **5 min**: Si se confirma fuga, notificar inmediatamente a Security Lead y CTO.
- **15 min**: Si la fuga afecta datos clasificados como `restricted`, activar protocolo de breach.
- **30 min**: Escalar a Legal/Compliance si hay implicaciones regulatorias (GDPR, datos personales).
- **60 min**: Preparar comunicación a usuarios afectados si se confirma exposición.
