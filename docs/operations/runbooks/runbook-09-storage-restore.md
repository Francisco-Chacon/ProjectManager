# Runbook: Restauración de archivos (MinIO/S3)

**Severidad:** High
**Propietario:** SRE / Platform Engineering
**Tiempo de respuesta:** 15 minutos

## Síntomas
- Archivos no accesibles: 404 en signed URLs generadas por el sistema.
- Error `NoSuchKey` o `NoSuchBucket` en logs de `api-orchestrator` al intentar acceder a `storage_key`.
- Usuarios no pueden descargar adjuntos, documentos o artefactos.
- `GET /attachments/:id/download` devuelve error `"Storage object not found"`.
- MinIO health check falla: `curl http://localhost:9000/minio/health/live` devuelve error.
- Alerta de monitoreo: bucket `inverai-dev` inaccesible.

## Diagnóstico
1. Verificar la conectividad a MinIO:
   ```bash
   curl -s http://localhost:9000/minio/health/live
   ```

2. Verificar que el bucket existe:
   ```bash
   docker exec inverai-minio mc ls inverai-minio/
   ```

3. Verificar las políticas del bucket:
   ```bash
   docker exec inverai-minio mc policy get inverai-minio/inverai-dev
   # Debe devolver "none" (private)
   ```

4. Verificar archivos específicos que fallan:
   ```bash
   docker exec inverai-minio mc ls inverai-minio/inverai-dev/<STORAGE_KEY>/
   ```

5. Revisar logs del api-orchestrator para errores de storage:
   ```bash
   docker logs inverai-api-orchestrator --tail 200 2>&1 | grep -iE "minio|storage|s3|nosuchkey|accessdenied|bucket"
   ```

6. Verificar espacio en disco del volumen MinIO:
   ```bash
   docker exec inverai-minio df -h /data
   ```

7. Revisar integridad del volumen:
   ```bash
   docker volume inspect inverai_minio_data
   ```

## Mitigación inmediata
1. Deshabilitar uploads temporalmente:
   ```bash
   curl -X POST http://localhost:4000/admin/system/storage-uploads \
     -H "Content-Type: application/json" \
     -H "Authorization: Bearer $ADMIN_JWT" \
     -d '{"enabled": false, "reason": "Storage issue — investigating"}'
   ```

2. Si MinIO está caído, reiniciar:
   ```bash
   docker compose -f infra/docker/docker-compose.yml restart minio
   sleep 10
   # Verificar que vuelve healthy
   curl -s http://localhost:9000/minio/health/live
   ```

3. Si el bucket fue eliminado accidentalmente, recrear:
   ```bash
   docker exec inverai-minio mc mb --ignore-existing inverai-minio/inverai-dev
   docker exec inverai-minio mc anonymous set private inverai-minio/inverai-dev
   ```

4. Si hay archivos no accesibles por permisos incorrectos:
   ```bash
   docker exec inverai-minio mc anonymous set private inverai-minio/inverai-dev
   ```

## Resolución
1. Restaurar desde bucket mirror (si existe replicación):
   ```bash
   # Si hay un bucket mirror configurado
   docker exec inverai-minio mc mirror minio-mirror/inverai-dev inverai-minio/inverai-dev --overwrite
   ```

2. Restaurar desde backup (tarball del volumen):
   ```bash
   # Si existe backup en /backups/
   docker compose -f infra/docker/docker-compose.yml stop minio

   # Restaurar el volumen
   docker run --rm -v inverai_minio_data:/data -v /backups:/backup alpine \
     sh -c "rm -rf /data/* && tar xzf /backup/minio_backup_latest.tar.gz -C /data"

   docker compose -f infra/docker/docker-compose.yml up -d minio
   ```

3. Re-generar signed URLs para artefactos críticos después de la restauración:
   ```bash
   curl -X POST http://localhost:4000/admin/storage/regenerate-signed-urls \
     -H "Content-Type: application/json" \
     -H "Authorization: Bearer $ADMIN_JWT" \
     -d '{"resourceTypes": ["attachments", "documents", "artifacts"]}'
   ```

4. Si el problema fue espacio en disco, aumentar el volumen:
   ```bash
   # Opción 1: Limpiar objetos huérfanos (storage_key sin referencia en BD)
   docker exec inverai-postgres psql -U inverai -d inverai <<'SQL'
   -- Identificar storage_keys sin referencia
   SELECT a.storage_key
   FROM attachments a
   WHERE NOT EXISTS (
     SELECT 1 FROM messages m WHERE m.id = a.message_id
   );
   SQL

   # Opción 2: Expandir el volumen Docker
   # Depende del storage driver (overlay2, devicemapper, etc.)
   ```

5. Verificar que el adaptador `StorageAdapter` (`packages/storage-adapters/`) está correctamente configurado para apuntar al endpoint MinIO correcto:
   ```bash
   docker exec inverai-api-orchestrator printenv | grep -i minio
   # MINIO_ENDPOINT=minio
   # MINIO_PORT=9000
   # MINIO_ACCESS_KEY=...
   # MINIO_SECRET_KEY=...
   ```

6. Si se migró de MinIO a Supabase Storage o S3, verificar que el adaptador está configurado:
   ```bash
   curl -s http://localhost:4000/admin/components?type=storage_provider \
     -H "Authorization: Bearer $ADMIN_JWT" | jq .
   ```

## Verificación
1. Probar upload de un archivo de prueba:
   ```bash
   echo "test content" > /tmp/test_upload.txt
   curl -X POST http://localhost:4000/attachments/upload \
     -H "Authorization: Bearer $ADMIN_JWT" \
     -F "file=@/tmp/test_upload.txt" | jq .
   ```

2. Probar download del archivo recién subido:
   ```bash
   curl -s http://localhost:4000/attachments/<ATTACHMENT_ID>/download \
     -H "Authorization: Bearer $ADMIN_JWT" \
     -o /tmp/test_download.txt
   diff /tmp/test_upload.txt /tmp/test_download.txt && echo "OK: Files match"
   ```

3. Verificar que los archivos existentes son accesibles:
   ```bash
   docker exec inverai-postgres psql -U inverai -d inverai \
     -c "SELECT id, file_name, storage_key, size, status FROM attachments LIMIT 10;"

   # Para cada storage_key, verificar que existe en MinIO:
   docker exec inverai-minio mc ls inverai-minio/inverai-dev/<STORAGE_KEY>
   ```

4. Re-habilitar uploads:
   ```bash
   curl -X POST http://localhost:4000/admin/system/storage-uploads \
     -H "Content-Type: application/json" \
     -H "Authorization: Bearer $ADMIN_JWT" \
     -d '{"enabled": true}'
   ```

5. Verificar health del componente storage:
   ```bash
   curl -s http://localhost:4000/health/components | jq '.components[] | select(.name | test("minio|storage|s3"))'
   ```

## Prevención
- Configurar bucket mirroring de MinIO a un bucket secundario (o Supabase Storage).
- Configurar backups diarios del volumen `inverai_minio_data`.
- Ejecutar `mc admin heal` periódicamente para detectar corrupción silenciosa.
- Monitorear espacio en disco del volumen MinIO (alerta al 80%).
- Implementar verificación periódica de integridad: cruzar `storage_key` en BD vs objetos en MinIO.
- Mantener documentado el mapeo de buckets a entidades en `docs/architecture/storage-mapping.md`.
- Configurar retención y ciclo de vida de objetos en MinIO.

## Escalamiento
- **15 min**: Si el reinicio de MinIO no resuelve, escalar a SRE.
- **30 min**: Si se requiere restauración desde backup, escalar a Platform Engineering Lead.
- **60 min**: Si no hay backup disponible, escalar a Engineering Manager y activar protocolo de pérdida de datos.
