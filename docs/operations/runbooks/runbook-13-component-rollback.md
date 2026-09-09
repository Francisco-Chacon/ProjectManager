# Runbook: Rollback de imagen o componente externo

**Severidad:** High
**Propietario:** Platform Engineering
**Tiempo de respuesta:** 10 minutos

## Síntomas
- Nueva versión de Hermes, Pi, OpenCode, o cualquier componente externo causa regresiones.
- Tasks que funcionaban correctamente ahora fallan con la nueva versión.
- Tests de benchmark muestran degradación de rendimiento o resultados incorrectos.
- Logs muestran errores nuevos que no ocurrían con la versión anterior.
- Comportamiento inesperado en features que antes funcionaban (regresión funcional).
- Alertas del circuit breaker sobre el componente actualizado.

## Componentes sujetos a rollback

| Componente | Imagen/Paquete | Versión actual (fijada) | Dónde se configura |
|------------|---------------|------------------------|-------------------|
| Hermes Agent | `inverai/hermes-agent:dev` | local build | `infra/docker/docker-compose.yml` |
| Pi Worker | `inverai/pi-worker:dev` | local build | `infra/docker/docker-compose.yml` |
| OpenCode Runtime | `@inverai/agent-runtime-adapters` | lockfile | `packages/agent-runtime-adapters/` |
| PostgreSQL | `pgvector/pgvector:pg16` | `pg16` | `infra/docker/docker-compose.yml` |
| Redis | `redis:7.4-alpine` | `7.4` | `infra/docker/docker-compose.yml` |
| MinIO | `minio/minio:RELEASE.2024-12-18T13-15-44Z` | digest | `infra/docker/docker-compose.yml` |
| Traefik | `traefik:v3.2.0` | `v3.2.0` | `infra/docker/docker-compose.yml` |
| Modelo IA (provider) | configurable por org | variable | `provider_policies` + `models` |
| Node.js (sandbox) | `node:22-alpine` | variable | `agent-worker.service.ts` |

## Diagnóstico
1. Identificar el componente que cambió:
   ```bash
   # Ver último deploy
   git log --oneline -10 -- infra/docker/
   git log --oneline -10 -- packages/agent-runtime-adapters/
   git log --oneline -10 -- pnpm-lock.yaml
   ```

2. Verificar el component registry:
   ```bash
   curl -s http://localhost:4000/admin/components \
     -H "Authorization: Bearer $ADMIN_JWT" | jq '.[] | select(.status == "approved") | {name, version, hash, updatedAt}'
   ```

3. Revisar logs del componente con problemas:
   ```bash
   # Si es Hermes:
   docker logs inverai-hermes-agent --tail 200 2>&1 | grep -iE "error|regression|version"

   # Si es Pi Worker:
   docker logs inverai-pi-worker --tail 200 2>&1 | grep -iE "error|regression|version"

   # Si es API:
   docker logs inverai-api-orchestrator --tail 200 2>&1 | grep -iE "runtime|error|regression"
   ```

4. Comparar métricas antes y después del cambio:
   ```bash
   curl -s http://localhost:4000/admin/system/health \
     -H "Authorization: Bearer $ADMIN_JWT" | jq '.'
   ```

5. Ejecutar benchmark suite contra la versión actual (problemática):
   ```bash
   pnpm test:e2e -- --testPathPattern="benchmark"
   # Guardar resultados para comparar con la versión anterior
   ```

6. Revisar los resultados de seguridad del componente nuevo:
   ```bash
   curl -s http://localhost:4000/admin/components/<COMPONENT_ID>/sbom \
     -H "Authorization: Bearer $ADMIN_JWT" | jq '.'
   ```

## Mitigación inmediata
### Rollback de imágenes Docker (containers)
```bash
# 1. Identificar la versión anterior en git log o component registry
git log --oneline -20 -- infra/docker/docker-compose.yml

# 2. Revertir el tag/imagen en docker-compose.yml a la versión anterior
#    Ejemplo: si Hermes pasó de v1.2.3 a v1.3.0 y v1.3.0 es la problemática:
```

Editar `infra/docker/docker-compose.yml`:
```yaml
hermes-agent:
  image: inverai/hermes-agent:v1.2.3  # Revertir de dev/v1.3.0 a v1.2.3
  # o para imágenes locales:
  # build:
  #   context: ../../services/hermes-agent
  #   dockerfile: Dockerfile.dev
  #   target: development
```

```bash
# 3. Reconstruir y reemplazar el contenedor con la versión anterior
docker compose -f infra/docker/docker-compose.yml up -d --force-recreate hermes-agent

# 4. Verificar que arranca con la versión correcta
docker exec inverai-hermes-agent cat /app/version.txt 2>/dev/null || \
  docker inspect inverai-hermes-agent --format '{{.Config.Image}}'
```

### Rollback de paquete npm (runtime adapter)
```bash
# 1. Revertir el paquete a la versión anterior en package.json
# packages/agent-runtime-adapters/package.json
# "@inverai/opencode-runtime": "1.2.3"  # era 1.3.0

# 2. Reinstalar con la versión fijada
pnpm install --frozen-lockfile

# 3. Reconstruir
pnpm build --filter @inverai/agent-runtime-adapters

# 4. Reiniciar API
docker compose -f infra/docker/docker-compose.yml up -d --force-recreate api-orchestrator
```

### Rollback de modelo de IA (provider)
```bash
# 1. Actualizar provider_policies para usar el modelo anterior
curl -X PATCH http://localhost:4000/admin/provider-policies/<POLICY_ID> \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ADMIN_JWT" \
  -d '{
    "rules": {
      "default": "<MODELO_ANTERIOR>",  # Reemplazar con el ID del modelo a restaurar
      "fallback": "<MODELO_FALLBACK>"
    }
  }'

# 2. O deshabilitar la nueva versión del modelo en el registro:
curl -X POST http://localhost:4000/admin/components/<MODEL_COMPONENT_ID>/disable \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ADMIN_JWT" \
  -d '{"reason": "Model causing regressions — rolled back to previous version"}'
```

## Resolución
1. Una vez realizado el rollback, ejecutar benchmark suite:
   ```bash
   pnpm test:e2e -- --testPathPattern="benchmark" > /tmp/benchmark_after_rollback.txt
   ```

2. Comparar resultados con la versión problemática:
   ```bash
   diff /tmp/benchmark_before_rollback.txt /tmp/benchmark_after_rollback.txt
   ```

3. Verificar que los tests críticos pasan:
   ```bash
   pnpm test -- --testPathPattern="agent-worker|sandbox|provider|github"
   ```

4. Si el rollback fue exitoso, crear un issue en GitHub para trackear el problema:
   ```bash
   gh issue create \
     --repo owner/repo \
     --title "Rollback: <COMPONENT> v<NUEVA> → v<ANTERIOR> por regresiones" \
     --body "$(cat <<'EOF'
   ## Componente afectado
   <COMPONENT> v<NUEVA_VERSION>

   ## Regresiones detectadas
   - [Descripción de cada regresión]

   ## Acciones tomadas
   - Rollback a v<ANTERIOR_VERSION>
   - Benchmark ejecutado: [resultado]

   ## Próximos pasos
   - [ ] Investigar causa raíz en v<NUEVA_VERSION>
   - [ ] Corregir regresiones
   - [ ] Planear re-intento de actualización
   EOF
   )"
   ```

5. Documentar en un ADR por qué se hizo rollback:
   ```markdown
   # ADR-XXX: Rollback de <COMPONENT> v<NUEVA> a v<ANTERIOR>

   **Contexto:** El <FECHA> se actualizó <COMPONENT> de v<ANTERIOR> a v<NUEVA>.

   **Problema:** La nueva versión causó las siguientes regresiones:
   - [Regresión 1: descripción, impacto, evidencia]
   - [Regresión 2: descripción, impacto, evidencia]

   **Alternativas consideradas:**
   1. Mantener v<NUEVA> y aplicar hotfix → Riesgo: desconocer alcance total del problema.
   2. Rollback inmediato → Menor riesgo, recupera estabilidad.
   3. Dual-run (ambas versiones) → Complejidad operativa innecesaria para este caso.

   **Decisión:** Rollback inmediato a v<ANTERIOR>.

   **Consecuencias:**
   - Se pierden las mejoras de v<NUEVA> temporalmente.
   - Se requiere investigar y corregir antes del próximo intento de actualización.

   **Riesgos:**
   - v<ANTERIOR> puede tener vulnerabilidades ya corregidas en v<NUEVA>.
   - Si v<NUEVA> incluye un fix de seguridad crítico, evaluar trade-off.

   **Próximos pasos:**
   - Investigar causa raíz.
   - Agregar tests de regresión para evitar recurrencia.
   - Planear actualización una vez corregido.

   **Fecha de revisión:** <FECHA + 7 días>
   ```

6. Actualizar el component registry con el nuevo estado:
   ```bash
   curl -X POST http://localhost:4000/admin/components/<COMPONENT_ID>/disable \
     -H "Content-Type: application/json" \
     -H "Authorization: Bearer $ADMIN_JWT" \
     -d '{
       "reason": "Rollback: regresiones detectadas en v<NUEVA>. ADR-XXX documenta la decisión."
     }'
   ```

7. Si la versión anterior no está disponible como imagen, reconstruir desde el commit específico:
   ```bash
   git checkout <COMMIT_HASH_DE_VERSION_ANTERIOR>
   docker compose -f infra/docker/docker-compose.yml build <SERVICE>
   git checkout -  # Volver al branch actual
   docker tag inverai/<servicio>:dev inverai/<servicio>:v<ANTERIOR>
   ```

## Verificación
1. Confirmar que los servicios están corriendo con la versión correcta:
   ```bash
   docker ps --format "table {{.Names}}\t{{.Image}}\t{{.Status}}" | grep inverai
   ```

2. Ejecutar smoke tests completos:
   ```bash
   pnpm test:e2e -- --testPathPattern="smoke"
   ```

3. Verificar que las métricas de error volvieron a niveles normales:
   ```bash
   curl -s http://localhost:4000/health/components | jq '.components[] | select(.status != "healthy")'
   # Debe devolver vacío
   ```

4. Confirmar que las tasks que fallaban con la versión nueva ahora funcionan:
   ```bash
   # Ejecutar una task representativa del problema
   curl -X POST http://localhost:4000/tasks \
     -H "Content-Type: application/json" \
     -H "Authorization: Bearer $ADMIN_JWT" \
     -d '{
       "type": "verification",
       "projectId": "<PROJECT_ID>",
       "repositoryId": "<REPO_ID>",
       "description": "Verify rollback: test previously failing scenario"
     }' | jq .
   ```

5. Notificar al equipo:
   ```bash
   # Enviar mensaje al canal #platform-ops:
   # "ROLLBACK COMPLETADO: <COMPONENT> vuelve a v<ANTERIOR>. Regresiones detectadas en v<NUEVA>.
   #  ADR-XXX documenta la decisión. Issue #<N> para seguimiento."
   ```

## Prevención
- **Siempre** fijar versiones por digest o tag inmutable en `docker-compose.yml` — nunca usar `latest`.
- Implementar canary deployments: desplegar nueva versión solo para un subconjunto de tasks/organizaciones.
- Mantener siempre disponible la versión anterior (no eliminar imágenes inmediatamente después de actualizar).
- Ejecutar benchmark suite ANTES de promover una actualización a todas las orgs.
- Actualizar el component registry (`POST /admin/components/register`) con cada cambio de versión.
- Toda actualización de componente externo debe pasar por:
  1. Registro en component registry
  2. SBOM y escaneo de seguridad (Trivy, Syft, Grype)
  3. Revisión de licencia
  4. Tests de integración
  5. Aprobación en PR

## Escalamiento
- **10 min**: Si el rollback no resuelve (la versión anterior también falla), escalar a Platform Engineering Lead.
- **20 min**: Si el rollback requiere cambios en múltiples servicios acoplados, escalar a todo el equipo de engineering.
- **30 min**: Si hay pérdida de datos o corrupción por la versión problemática, activar runbook-08-postgres-restore o runbook-09-storage-restore.
- **60 min**: Si no se puede determinar la versión anterior funcional, declarar incidente mayor.
