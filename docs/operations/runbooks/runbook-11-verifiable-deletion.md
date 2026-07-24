# Runbook: Eliminación verificable

**Severidad:** High
**Propietario:** Security / Platform Engineering
**Tiempo de respuesta:** 24 horas (proceso planificado)

## Alcance
Este runbook cubre la eliminación completa y verificable de datos de:
- Un proyecto completo (todos sus recursos)
- Una organización completa (todos sus proyectos y datos)
- Un recurso específico (si aplica)

## Procedimiento de eliminación

### Fase 1: Soft delete (marcar para eliminación)
```bash
# Soft delete de proyecto
curl -X PATCH http://localhost:4000/projects/<PROJECT_ID> \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ADMIN_JWT" \
  -d '{
    "status": "pending_deletion",
    "deletionRequestedBy": "<ADMIN_USER_ID>",
    "deletionRequestedAt": "'$(date -u +%Y-%m-%dT%H:%M:%SZ)'"
  }'

# Soft delete de organización
curl -X PATCH http://localhost:4000/admin/organizations/<ORG_ID> \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ADMIN_JWT" \
  -d '{
    "status": "pending_deletion",
    "deletionRequestedBy": "<ADMIN_USER_ID>"
  }'
```

### Fase 2: Período de gracia (7 días por defecto)
1. Los datos permanecen accesibles pero marcados como `pending_deletion`.
2. Los usuarios de la org/proyecto reciben notificación de eliminación programada.
3. Se bloquean nuevas operaciones (escritura) sobre los recursos marcados:
   ```bash
   curl -X POST http://localhost:4000/admin/system/lock-resource \
     -H "Content-Type: application/json" \
     -H "Authorization: Bearer $ADMIN_JWT" \
     -d '{"resourceType": "project", "resourceId": "<PROJECT_ID>", "lockType": "readonly"}'
   ```

4. Si se requiere cancelar la eliminación durante el período de gracia:
   ```bash
   curl -X PATCH http://localhost:4000/projects/<PROJECT_ID> \
     -H "Content-Type: application/json" \
     -H "Authorization: Bearer $ADMIN_JWT" \
     -d '{"status": "active", "deletionRequestedBy": null, "deletionRequestedAt": null}'
   ```

### Fase 3: Verificar backups excluidos (auditoría pre-eliminación)
1. Confirmar que los backups de los últimos 30 días NO serán eliminados:
   - Los backups completos (`pg_dump -Fc`) se retienen según política.
   - Verificar que las políticas de retención NO se aplican a datos `pending_deletion`:
   ```sql
   SELECT * FROM retention_policies
   WHERE organization_id = '<ORG_ID>'
   ORDER BY resource_type;
   ```

2. Generar un snapshot de auditoría (evidencia de lo que se va a eliminar):
   ```bash
   docker exec inverai-postgres pg_dump -U inverai -d inverai \
     --schema-only \
     --table=organizations \
     --table=projects \
     --table=tasks \
     --table=conversations \
     --table=memories \
     --table=documents \
     --table=requirements \
     --table=pull_requests \
     --table=agent_runs \
     --where="organization_id = '<ORG_ID>'" \
     > /backups/deletion_audit_<ORG_ID>_$(date +%Y%m%d).sql
   ```

3. Generar conteo de registros a eliminar por tabla:
   ```sql
   DO $$
   DECLARE
     rec record;
     cnt bigint;
   BEGIN
     FOR rec IN
       SELECT table_name FROM information_schema.columns
       WHERE column_name = 'organization_id' AND table_schema = 'public'
     LOOP
       EXECUTE format(
         'SELECT COUNT(*) FROM %I WHERE organization_id = %L',
         rec.table_name, '<ORG_ID>'
       ) INTO cnt;
       RAISE NOTICE 'Table: % → Rows to delete: %', rec.table_name, cnt;
     END LOOP;
   END $$;
   ```

### Fase 4: Hard delete (eliminación definitiva)
```bash
# 1. Eliminar archivos de storage (MinIO/S3) asociados:
#    Obtener storage_keys a eliminar
docker exec inverai-postgres psql -U inverai -d inverai -t -A \
  -c "SELECT storage_key FROM attachments a JOIN messages m ON a.message_id = m.id JOIN conversations c ON m.conversation_id = c.id WHERE c.organization_id = '<ORG_ID>';" \
  > /tmp/keys_to_delete.txt

docker exec inverai-postgres psql -U inverai -d inverai -t -A \
  -c "SELECT storage_key FROM documents WHERE organization_id = '<ORG_ID>';" \
  >> /tmp/keys_to_delete.txt

docker exec inverai-postgres psql -U inverai -d inverai -t -A \
  -c "SELECT storage_key FROM artifacts WHERE organization_id = '<ORG_ID>';" \
  >> /tmp/keys_to_delete.txt

#    Eliminar objetos de MinIO
while IFS= read -r key; do
  [ -z "$key" ] && continue
  docker exec inverai-minio mc rm "inverai-minio/inverai-dev/$key" 2>/dev/null || true
done < /tmp/keys_to_delete.txt

# 2. Eliminar registros de la base de datos en orden (respetando FK constraints):
docker exec inverai-postgres psql -U inverai -d inverai <<SQL
BEGIN;

-- Paso 1: Eliminar entidades dependientes (hojas del grafo)
DELETE FROM run_steps WHERE agent_run_id IN (SELECT id FROM agent_runs WHERE task_id IN (SELECT id FROM tasks WHERE organization_id = '<ORG_ID>'));
DELETE FROM tool_calls WHERE agent_run_id IN (SELECT id FROM agent_runs WHERE task_id IN (SELECT id FROM tasks WHERE organization_id = '<ORG_ID>'));
DELETE FROM memory_links WHERE memory_id IN (SELECT id FROM memories WHERE organization_id = '<ORG_ID>');
DELETE FROM memory_conflicts WHERE memory_id_a IN (SELECT id FROM memories WHERE organization_id = '<ORG_ID>') OR memory_id_b IN (SELECT id FROM memories WHERE organization_id = '<ORG_ID>');
DELETE FROM memory_versions WHERE memory_id IN (SELECT id FROM memories WHERE organization_id = '<ORG_ID>');

-- Paso 2: Eliminar entidades de negocio
DELETE FROM retrieval_events WHERE organization_id = '<ORG_ID>';
DELETE FROM ingestion_jobs WHERE organization_id = '<ORG_ID>';
DELETE FROM document_versions WHERE organization_id = '<ORG_ID>';
DELETE FROM document_chunks WHERE document_id IN (SELECT id FROM documents WHERE organization_id = '<ORG_ID>');
DELETE FROM artifacts WHERE organization_id = '<ORG_ID>';
DELETE FROM pull_requests WHERE task_id IN (SELECT id FROM tasks WHERE organization_id = '<ORG_ID>');
DELETE FROM agent_runs WHERE task_id IN (SELECT id FROM tasks WHERE organization_id = '<ORG_ID>');
DELETE FROM tasks WHERE organization_id = '<ORG_ID>';
DELETE FROM approvals WHERE organization_id = '<ORG_ID>';
DELETE FROM issues WHERE organization_id = '<ORG_ID>';
DELETE FROM requirement_versions WHERE requirement_id IN (SELECT id FROM requirements WHERE organization_id = '<ORG_ID>');
DELETE FROM requirements WHERE organization_id = '<ORG_ID>';
DELETE FROM attachments WHERE message_id IN (SELECT id FROM messages WHERE conversation_id IN (SELECT id FROM conversations WHERE organization_id = '<ORG_ID>'));
DELETE FROM messages WHERE conversation_id IN (SELECT id FROM conversations WHERE organization_id = '<ORG_ID>');
DELETE FROM conversations WHERE organization_id = '<ORG_ID>';
DELETE FROM memories WHERE organization_id = '<ORG_ID>';
DELETE FROM documents WHERE organization_id = '<ORG_ID>';
DELETE FROM skill_versions WHERE skill_id IN (SELECT id FROM skills WHERE organization_id = '<ORG_ID>');
DELETE FROM skills WHERE organization_id = '<ORG_ID>';
DELETE FROM decisions WHERE organization_id = '<ORG_ID>';
DELETE FROM adrs WHERE organization_id = '<ORG_ID>';

-- Paso 3: Eliminar entidades de infraestructura
DELETE FROM retention_policies WHERE organization_id = '<ORG_ID>';
DELETE FROM budgets WHERE organization_id = '<ORG_ID>';
DELETE FROM provider_policies WHERE organization_id = '<ORG_ID>';
DELETE FROM models WHERE provider_id IN (SELECT id FROM providers WHERE organization_id = '<ORG_ID>');
DELETE FROM providers WHERE organization_id = '<ORG_ID>';

-- Paso 4: Eliminar entidades de acceso
DELETE FROM repository_permissions WHERE repository_id IN (SELECT id FROM repositories WHERE organization_id = '<ORG_ID>');
DELETE FROM repository_permissions WHERE user_id IN (SELECT id FROM users WHERE organization_id = '<ORG_ID>');
DELETE FROM repositories WHERE organization_id = '<ORG_ID>';
DELETE FROM memberships WHERE organization_id = '<ORG_ID>';

-- Paso 5: Eliminar entidades raíz
DELETE FROM projects WHERE organization_id = '<ORG_ID>';
DELETE FROM users WHERE organization_id = '<ORG_ID>';
DELETE FROM audit_events WHERE organization_id = '<ORG_ID>';

-- Paso 6: Eliminar la organización
DELETE FROM organizations WHERE id = '<ORG_ID>';

COMMIT;
SQL
```

### Fase 5: Certificar eliminación (verificación)
1. Verificar CERO resultados en todas las tablas para la organización:
   ```sql
   DO $$
   DECLARE
     rec record;
     cnt bigint;
   BEGIN
     FOR rec IN
       SELECT table_name FROM information_schema.columns
       WHERE column_name = 'organization_id' AND table_schema = 'public'
     LOOP
       EXECUTE format(
         'SELECT COUNT(*) FROM %I WHERE organization_id = %L',
         rec.table_name, '<ORG_ID>'
       ) INTO cnt;
       IF cnt > 0 THEN
         RAISE EXCEPTION 'TABLE % STILL HAS % ROWS FOR ORG %', rec.table_name, cnt, '<ORG_ID>';
       END IF;
     END LOOP;
     RAISE NOTICE 'VERIFIED: Zero records remaining for organization <%>';
   END $$;
   ```

2. Verificar que no hay archivos en storage:
   ```bash
   docker exec inverai-minio mc find inverai-minio/inverai-dev --path "<ORG_ID>" 2>&1
   # No debe retornar objetos.
   ```

3. Verificar que no hay índices vectoriales residuales:
   ```bash
   docker exec inverai-postgres psql -U inverai -d inverai \
     -c "SELECT indexname FROM pg_indexes WHERE indexname LIKE '%<ORG_ID>%';"
   # Debe devolver 0 rows.
   ```

4. Calcular checksum de tablas afectadas (comparar con pre-deletion si aplica):
   ```bash
   docker exec inverai-postgres psql -U inverai -d inverai -t -A \
     -c "SELECT md5(COUNT(*)::text) FROM projects WHERE organization_id = '<ORG_ID>';"
   # Debe devolver md5 de NULL/0 (no md5 de un número positivo).
   ```

5. Generar certificado de eliminación:
   ```markdown
   # Certificado de Eliminación

   **Organización/Proyecto:** <ORG_ID> / <PROJECT_ID>
   **Fecha de eliminación:** 2026-07-21T12:00:00Z
   **Solicitado por:** <ADMIN_USER_ID>
   **Ejecutado por:** <OPERATOR_USER_ID>
   **Método:** Hard delete con verificación de ceros resultados
   **Tablas verificadas:** 30
   **Registros eliminados:** <COUNT>
   **Archivos de storage eliminados:** <COUNT>
   **Backups retenidos:** 30 días (hasta 2026-08-21)
   **Firma:** [Hash del audit log de esta operación]
   ```

6. Registrar en audit log:
   ```sql
   INSERT INTO audit_events (
     organization_id, action, resource_type, resource_id, metadata
   ) VALUES (
     '<ORG_ID>',
     'verifiable_deletion.completed',
     'organization',
     '<ORG_ID>',
     '{
       "tablesCleared": 30,
       "storageKeysDeleted": <COUNT>,
       "deletionCertificateHash": "<HASH>",
       "operatorId": "<OPERATOR_ID>"
     }'
   );
   ```

## Verificación independiente (tercer paso)
1. Un segundo operador (no quien ejecutó la eliminación) debe:
   ```bash
   # Re-ejecutar la verificación de ceros resultados
   docker exec inverai-postgres psql -U inverai -d inverai \
     -c "SELECT COUNT(*) FROM projects WHERE organization_id = '<ORG_ID>';"
   ```

2. Confirmar que los archivos en MinIO fueron eliminados.

3. Firmar el certificado de eliminación como verificador.

## Prevención
- Nunca ejecutar `hard delete` sin el período de gracia.
- Mantener los backups según política de retención (30 días).
- Documentar cada eliminación en `docs/operations/deletion-log.md`.
- Implementar confirmación de doble factor para eliminaciones (dos admins deben aprobar).

## Escalamiento
- Si la verificación falla (quedan registros): repetir Fase 4 hasta que todas las tablas queden en cero.
- Si no se pueden eliminar archivos de storage (permisos, locks): escalar a SRE.
- Si el período de gracia debe extenderse: actualizar `deletionRequestedAt` a nueva fecha.
