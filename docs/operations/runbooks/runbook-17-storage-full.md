# Runbook: Storage lleno

**Severidad:** High
**Propietario:** Platform Engineering
**Tiempo de respuesta:** 30 minutos

## Contexto
El storage (MinIO/Supabase Storage) tiene límites de capacidad. La spec exige límites de tamaño, cuotas y alertas (Anexo A). Sin manejo, el sistema falla silenciosamente al intentar guardar archivos.

## Síntomas
- Uploads de attachments/documentos fallan con error 507 (Insufficient Storage) o timeout
- Logs: `StorageAdapter: putObject failed — quota exceeded`
- Usuarios reportan "no puedo adjuntar archivos"
- Alerta de Prometheus: `storage_used_percent > 80`

## Procedimiento

### 1. Verificar uso actual
```bash
# MinIO
docker exec inverai-minio mc du inverai-minio/inverai-dev

# Supabase Storage (si aplica)
curl -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" \
  "https://<PROJECT>.supabase.co/storage/v1/status"
```

### 2. Identificar qué consume más espacio
```bash
# Top 10 organizaciones por storage usado (aproximado vía DB)
docker exec inverai-postgres psql -U inverai -d inverai <<SQL
SELECT
  o.name AS org,
  COUNT(DISTINCT a.id) AS attachments,
  COUNT(DISTINCT d.id) AS documents,
  SUM(COALESCE(a.size, 0)) + SUM(COALESCE(d.size, 0)) AS total_bytes
FROM organizations o
LEFT JOIN conversations c ON c.organization_id = o.id
LEFT JOIN messages m ON m.conversation_id = c.id
LEFT JOIN attachments a ON a.message_id = m.id
LEFT JOIN documents d ON d.organization_id = o.id
GROUP BY o.id, o.name
ORDER BY total_bytes DESC
LIMIT 10;
SQL
```

### 3. Liberar espacio — attachments antiguos
```bash
# Eliminar attachments de conversaciones archivadas (>90 días)
docker exec inverai-postgres psql -U inverai -d inverai <<SQL
DELETE FROM attachments a
USING messages m, conversations c
WHERE a.message_id = m.id
  AND m.conversation_id = c.id
  AND c.status = 'archived'
  AND c.updated_at < now() - interval '90 days';
SQL
```

### 4. Liberar espacio — documentos huérfanos
```bash
docker exec inverai-postgres psql -U inverai -d inverai \
  -c "SELECT storage_key FROM documents WHERE status = 'pending_deletion' AND updated_at < now() - interval '7 days';" \
  > /tmp/orphaned_docs.txt

while IFS= read -r key; do
  [ -z "$key" ] && continue
  docker exec inverai-minio mc rm "inverai-minio/inverai-dev/$key" 2>/dev/null || true
done < /tmp/orphaned_docs.txt
```

### 5. Aumentar cuota (si es viable)
```bash
# Aumentar límite de storage para la organización
curl -X PATCH http://localhost:4000/admin/organizations/<ORG_ID>/quota \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ADMIN_JWT" \
  -d '{"storageLimitBytes": 10737418240}'  # 10 GB
```

### 6. Notificar a admins de organizaciones que exceden el 80%
```bash
curl -X POST http://localhost:4000/admin/notifications/broadcast \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ADMIN_JWT" \
  -d '{"type": "storage_warning", "title": "Storage al 80% — revisar adjuntos"}'
```

## Prevención
- Alerta de Prometheus cuando `storage_used_bytes / storage_limit_bytes > 0.8`
- Notificación automática a admins de organización al 80%
- Política de retención: attachments >180 días se marcan para revisión
- Cuota por organización configurable por admin

## Escalamiento
- Si no se puede liberar espacio: contactar SRE para expandir volumen MinIO.
- Si el storage está lleno y no hay presupuesto para expandir: pausar uploads, notificar a todos los admins.
