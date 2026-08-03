# Runbook: Caída de Graphify

**Severidad:** Medium
**Propietario:** Platform Engineering
**Tiempo de respuesta:** 1 hora

## Contexto
Graphify genera grafos de conocimiento del codebase. Su indisponibilidad NO debe bloquear el flujo básico de tareas (RNF-16).

## Síntomas
- `graphify-job` en estado `failed` o `error`
- Sin nuevos grafos generados para repositorios recién incorporados
- Logs: `GraphifyService: generation failed`

## Procedimiento

### 1. Verificar estado del job
```bash
# Revisar último grafo generado por repositorio
docker exec inverai-postgres psql -U inverai -d inverai \
  -c "SELECT repository_id, commit_sha, status, generated_at FROM graphs ORDER BY generated_at DESC LIMIT 10;"
```

### 2. Reintentar generación para el commit actual
```bash
curl -X POST http://localhost:4000/admin/jobs/graphify/trigger \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ADMIN_JWT" \
  -d '{"repositoryId": "<REPO_ID>"}'
```

### 3. Si el reintento falla — fallback
El sistema automáticamente degrada a búsqueda textual (FTS) y RAG sin grafo. Verificar:
```bash
# Confirmar que las tareas se ejecutan sin Graphify
docker exec inverai-postgres psql -U inverai -d inverai \
  -c "SELECT status, COUNT(*) FROM tasks WHERE created_at > now() - interval '1 hour' GROUP BY status;"
```

### 4. Reconstruir índice desde cero
```bash
# Limpiar grafos antiguos del repositorio problemático
docker exec inverai-postgres psql -U inverai -d inverai \
  -c "DELETE FROM graphs WHERE repository_id = '<REPO_ID>' AND status = 'failed';"

# Volver a disparar generación
curl -X POST http://localhost:4000/admin/jobs/graphify/trigger \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ADMIN_JWT" \
  -d '{"repositoryId": "<REPO_ID>", "forceRegenerate": true}'
```

## Escalamiento
- Si falla tras 3 reintentos: escalar a Platform Engineering.
- El flujo básico de tareas sigue funcionando sin Graphify (solo se pierde contexto estructural).
