# Runbook: Eliminación verificable

**Severidad:** High
**Propietario:** Security / Platform Engineering
**Tiempo de respuesta:** 24 horas (proceso planificado) | GDPR: 30 días máximo

## Alcance
Este runbook cubre la eliminación completa y verificable de datos de:
- Un proyecto completo (todos sus recursos)
- Una organización completa (todos sus proyectos y datos)
- Un recurso específico (si aplica)
- Solicitudes GDPR Article 17 (Right to Erasure)

## GDPR Compliance
- **Plazo máximo**: 30 días naturales desde la solicitud verificada del titular.
- **Verificación de identidad**: requerir documento de identidad o autenticación robusta antes de procesar.
- **Notificación a terceros**: informar a proveedores IA (OpenRouter) que procesaron datos del titular.
- **Registro**: documentar la solicitud, verificación, ejecución y notificación en `audit_events`.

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

### Fase 2: Período de gracia (7 días por defecto, 30 días para GDPR)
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
1. Confirmar que los backups de los últimos 30 días NO serán eliminados.
2. Generar un snapshot de auditoría (evidencia de lo que se va a eliminar):
   ```bash
   docker exec inverai-postgres pg_dump -U inverai -d inverai \
     --schema-only \
     --table=organizations \
     --table=projects \
     --table=repositories \
     --table=tasks \
     --table=conversations \
     --table=memories \
     --table=documents \
     --table=requirements \
     --table=pull_requests \
     --table=agent_runs \
     --table=environments \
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
docker exec inverai-postgres psql -U inverai -d inverai -t -A \
  -c "SELECT a.storage_key FROM attachments a JOIN messages m ON a.message_id = m.id JOIN conversations c ON m.conversation_id = c.id WHERE c.organization_id = '<ORG_ID>';" \
  > /tmp/keys_to_delete.txt

docker exec inverai-postgres psql -U inverai -d inverai -t -A \
  -c "SELECT storage_key FROM documents WHERE organization_id = '<ORG_ID>';" \
  >> /tmp/keys_to_delete.txt

docker exec inverai-postgres psql -U inverai -d inverai -t -A \
  -c "SELECT storage_key FROM graphs WHERE organization_id = '<ORG_ID>';" \
  >> /tmp/keys_to_delete.txt

#    Eliminar objetos de MinIO
while IFS= read -r key; do
  [ -z "$key" ] && continue
  docker exec inverai-minio mc rm "inverai-minio/inverai-dev/$key" 2>/dev/null || true
done < /tmp/keys_to_delete.txt

# 2. Eliminar registros de la base de datos en orden (respetando FK constraints):
docker exec inverai-postgres psql -U inverai -d inverai <<SQL
BEGIN;

-- Paso 1: Hojas del grafo (sin FKs entrantes de otras tablas)
DELETE FROM tool_calls WHERE agent_run_id IN (SELECT id FROM agent_runs WHERE task_id IN (SELECT id FROM tasks WHERE organization_id = '<ORG_ID>'));
DELETE FROM memory_links WHERE memory_id IN (SELECT id FROM memories WHERE organization_id = '<ORG_ID>');
DELETE FROM document_chunks WHERE document_id IN (SELECT id FROM documents WHERE organization_id = '<ORG_ID>');
DELETE FROM role_permissions WHERE role_id IN (SELECT id FROM roles WHERE organization_id = '<ORG_ID>');

-- Paso 2: Entidades dependientes
DELETE FROM retrieval_events WHERE organization_id = '<ORG_ID>';
DELETE FROM deletion_proofs WHERE organization_id = '<ORG_ID>';
DELETE FROM pull_requests WHERE task_id IN (SELECT id FROM tasks WHERE organization_id = '<ORG_ID>');
DELETE FROM agent_runs WHERE task_id IN (SELECT id FROM tasks WHERE organization_id = '<ORG_ID>');

-- Paso 3: Entidades de negocio
DELETE FROM attachments WHERE message_id IN (SELECT id FROM messages WHERE conversation_id IN (SELECT id FROM conversations WHERE organization_id = '<ORG_ID>'));
DELETE FROM messages WHERE conversation_id IN (SELECT id FROM conversations WHERE organization_id = '<ORG_ID>');
DELETE FROM conversations WHERE organization_id = '<ORG_ID>';
DELETE FROM requirements WHERE organization_id = '<ORG_ID>';
DELETE FROM tasks WHERE organization_id = '<ORG_ID>';
DELETE FROM memories WHERE organization_id = '<ORG_ID>';
DELETE FROM documents WHERE organization_id = '<ORG_ID>';
DELETE FROM skills WHERE organization_id = '<ORG_ID>';

-- Paso 4: Entidades de acceso y configuración
DELETE FROM user_provider_keys WHERE organization_id = '<ORG_ID>';
DELETE FROM provider_blocks WHERE organization_id = '<ORG_ID>';
DELETE FROM user_repositories WHERE repository_id IN (SELECT id FROM repositories WHERE organization_id = '<ORG_ID>');
DELETE FROM user_repositories WHERE user_id IN (SELECT id FROM users WHERE organization_id = '<ORG_ID>');
DELETE FROM notifications WHERE organization_id = '<ORG_ID>';
DELETE FROM budgets WHERE organization_id = '<ORG_ID>';
DELETE FROM graphs WHERE organization_id = '<ORG_ID>';
DELETE FROM ai_models WHERE provider_id IN (SELECT id FROM providers WHERE organization_id = '<ORG_ID>');
DELETE FROM providers WHERE organization_id = '<ORG_ID>';
DELETE FROM system_settings WHERE organization_id = '<ORG_ID>';
DELETE FROM roles WHERE organization_id = '<ORG_ID>';
DELETE FROM environments WHERE organization_id = '<ORG_ID>';
DELETE FROM repositories WHERE organization_id = '<ORG_ID>';
DELETE FROM memberships WHERE organization_id = '<ORG_ID>';

-- Paso 5: Entidades raíz
DELETE FROM projects WHERE organization_id = '<ORG_ID>';
DELETE FROM audit_events WHERE organization_id = '<ORG_ID>';
DELETE FROM users WHERE organization_id = '<ORG_ID>';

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
   ```

3. Verificar que no hay índices vectoriales residuales:
   ```bash
   docker exec inverai-postgres psql -U inverai -d inverai \
     -c "SELECT indexname FROM pg_indexes WHERE indexname LIKE '%<ORG_ID>%';"
   ```

4. Generar certificado de eliminación:
   ```markdown
   # Certificado de Eliminación

   **Organización/Proyecto:** <ORG_ID> / <PROJECT_ID>
   **Fecha de eliminación:** <TIMESTAMP>
   **Solicitado por:** <ADMIN_USER_ID>
   **Ejecutado por:** <OPERATOR_USER_ID>
   **Método:** Hard delete con verificación de ceros resultados
   **Registros eliminados:** <COUNT>
   **Archivos de storage eliminados:** <COUNT>
   **Backups retenidos:** 30 días (hasta <DATE>)
   **Firma:** [Hash del audit log de esta operación]
   ```

5. Registrar en audit log:
   ```sql
   INSERT INTO audit_events (
     organization_id, action, resource_type, resource_id, metadata
   ) VALUES (
     '<ORG_ID>',
     'verifiable_deletion.completed',
     'organization',
     '<ORG_ID>',
     '{
       "tablesVerified": true,
       "storageKeysDeleted": <COUNT>,
       "deletionCertificateHash": "<HASH>",
       "operatorId": "<OPERATOR_ID>"
     }'
   );
   ```

## Verificación independiente (tercer paso)
1. Un segundo operador (no quien ejecutó la eliminación) debe:
   ```bash
   docker exec inverai-postgres psql -U inverai -d inverai \
     -c "SELECT COUNT(*) FROM projects WHERE organization_id = '<ORG_ID>';"
   ```
2. Confirmar que los archivos en MinIO fueron eliminados.
3. Firmar el certificado de eliminación como verificador.

## GDPR: Notificación post-eliminación
1. Notificar al titular de los datos que la eliminación se completó.
2. Notificar a proveedores externos (OpenRouter) que procesaron datos:
   - Enviar solicitud de eliminación a `privacy@openrouter.ai`.
   - Documentar la notificación en `audit_events` con `action: 'gdpr.third_party_notified'`.
3. Si OpenRouter confirma eliminación, registrarlo.

## Prevención
- Nunca ejecutar `hard delete` sin el período de gracia.
- Mantener los backups según política de retención (30 días).
- Documentar cada eliminación en `docs/operations/deletion-log.md`.
- Implementar confirmación de doble factor para eliminaciones (dos admins deben aprobar).
- Para GDPR: verificar identidad del solicitante antes de cualquier acción.

## Escalamiento
- Si la verificación falla (quedan registros): repetir Fase 4 hasta que todas las tablas queden en cero.
- Si no se pueden eliminar archivos de storage (permisos, locks): escalar a SRE.
- Si el período de gracia debe extenderse: actualizar `deletionRequestedAt` a nueva fecha.
- Si el proveedor externo no confirma eliminación en 30 días: escalar a Legal/DPO.
