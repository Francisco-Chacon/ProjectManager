# Runbook: Corrupción de índice MCP

**Severidad:** Medium
**Propietario:** Platform Engineering
**Tiempo de respuesta:** 2 horas

## Contexto
codebase-memory-mcp mantiene un índice persistente del código por proyecto. Su indisponibilidad NO debe bloquear el flujo básico (RNF-16).

## Síntomas
- Agente reporta "MCP tool not found" o respuestas vacías de codebase-memory-mcp
- Logs: `MCP index mismatch for commit <sha>`
- Búsquedas de símbolos/dependencias retornan resultados incorrectos

## Procedimiento

### 1. Verificar integridad del índice
```bash
docker exec inverai-postgres psql -U inverai -d inverai \
  -c "SELECT repository_id, commit_sha, status FROM component_registry WHERE name = 'codebase-memory-mcp';"
```

### 2. Invalidar caché y forzar reindexación
```bash
curl -X POST http://localhost:4000/admin/components/codebase-memory-mcp/reindex \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ADMIN_JWT" \
  -d '{"repositoryId": "<REPO_ID>", "invalidateCache": true}'
```

### 3. Reconstruir índice desde cero (si corrupción severa)
```bash
# 1. Detener el servicio MCP
docker stop inverai-codebase-memory-mcp

# 2. Eliminar volumen de índices del proyecto
docker volume rm inverai_mcp_indices_<PROJECT_SLUG> 2>/dev/null || true

# 3. Reiniciar servicio
docker start inverai-codebase-memory-mcp

# 4. Disparar reindexación completa
curl -X POST http://localhost:4000/admin/components/codebase-memory-mcp/reindex \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ADMIN_JWT" \
  -d '{"repositoryId": "<REPO_ID>", "fullRebuild": true}'
```

### 4. Verificar recuperación
```bash
# Confirmar que el índice responde
curl http://localhost:5003/health

# Verificar que el commit del índice coincide con el repo
docker exec inverai-postgres psql -U inverai -d inverai \
  -c "SELECT c.commit_sha as index_commit, r.default_branch FROM component_registry c JOIN repositories r ON r.id = '<REPO_ID>' WHERE c.name = 'codebase-memory-mcp';"
```

## Escalamiento
- Si el índice no se reconstruye tras 2 intentos: escalar a Platform Engineering.
- El agente usará búsqueda textual directa (grep) como fallback mientras MCP está caído.
