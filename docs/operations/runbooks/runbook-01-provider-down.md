# Runbook: Proveedor IA caído

**Severidad:** Critical
**Propietario:** SRE / Platform Engineering
**Tiempo de respuesta:** 5 minutos

## Síntomas
- Errores 5xx (502, 503, 504) desde OpenRouter u otro proveedor configurado.
- Latencia infinita en tareas que dependen del modelo (`tasks` en estado `running` sin progreso).
- En `/api/v1/health/components`: componente `openrouter` u otro provider en estado `unavailable` con circuit breaker `OPEN`.
- En logs del `api-orchestrator`: `"Circuit openrouter → OPEN"` o `"Provider request timeout"`.
- Errores tipo `ECONNREFUSED`, `ETIMEDOUT`, `429 Too Many Requests` en los logs de `agent-worker` o `hermes-agent`.
- Tareas nuevas quedan inmediatamente en `failed` con error `"Agent execution failed"`.

## Diagnóstico
1. Verificar estado del circuit breaker:
   ```bash
   curl -s http://localhost:4000/health/components | jq '.components[] | select(.name | test("openrouter|provider"))'
   ```

2. Probar conectividad directa al health endpoint del proveedor:
   ```bash
   curl -s -o /dev/null -w "%{http_code}" https://openrouter.ai/api/v1/auth/key \
     -H "Authorization: Bearer $OPENROUTER_API_KEY"
   ```
   Un 200 confirma que la API key es válida y el servicio responde.

3. Verificar logs recientes con errores del proveedor:
   ```bash
   docker logs inverai-api-orchestrator --tail 100 2>&1 | grep -iE "openrouter|provider|5xx|timeout|circuit"
   ```

4. Revisar el dashboard de estado público del proveedor:
   - OpenRouter: `https://status.openrouter.ai`
   - OpenAI: `https://status.openai.com`

## Mitigación inmediata
1. Activar fallback a un provider alternativo vía admin panel:
   ```bash
   curl -X POST http://localhost:4000/admin/components/comp-provider-fallback/disable \
     -H "Content-Type: application/json" \
     -H "Authorization: Bearer $ADMIN_JWT" \
     -d '{"reason": "Provider primary down — activating secondary fallback"}'
   ```

2. Si el circuit breaker está abierto y el provider ya recuperó, resetear manualmente:
   - Esto es gestionado automáticamente por el `CircuitBreakerService`; verificar que el cooldown (30s por defecto) ya pasó revisando `GET /health/components`.

3. Pausar la cola de tareas para evitar acumulación de fallos:
   ```bash
   curl -X POST http://localhost:4000/admin/system/pause-tasks \
     -H "Authorization: Bearer $ADMIN_JWT"
   ```

## Resolución
1. Actualizar `provider_policies` para usar un provider alternativo:
   ```bash
   # Consultar policies actuales
   curl -s http://localhost:4000/admin/provider-policies \
     -H "Authorization: Bearer $ADMIN_JWT" | jq .
   ```

2. Actualizar la policy para que el provider primario apunte al secundario:
   ```sql
   -- Identificar la policy activa
   SELECT id, name, rules FROM provider_policies WHERE enabled = true;

   -- Actualizar reglas para fallback al proveedor secundario
   UPDATE provider_policies
   SET rules = jsonb_set(rules, '{fallback,provider}', '"secondary-provider-id"')
   WHERE name = 'default';
   ```

3. Verificar que el provider alternativo tiene API key válida configurada en el Secret Manager.

4. Reanudar la cola de tareas una vez que el fallback está activo:
   ```bash
   curl -X POST http://localhost:4000/admin/system/resume-tasks \
     -H "Authorization: Bearer $ADMIN_JWT"
   ```

## Verificación
1. Ejecutar una tarea de prueba con el nuevo provider:
   ```bash
   curl -X POST http://localhost:4000/tasks \
     -H "Content-Type: application/json" \
     -H "Authorization: Bearer $ADMIN_JWT" \
     -d '{
       "type": "verification",
       "projectId": "test-project-id",
       "repositoryId": "test-repo-id",
       "description": "Probar provider alternativo tras caída del primario"
     }'
   ```
2. Monitorear el estado:
   ```bash
   curl -s http://localhost:4000/tasks/<TASK_ID>/flow-status \
     -H "Authorization: Bearer $ADMIN_JWT" | jq .
   ```
3. Confirmar que el circuit breaker del provider original vuelve a `CLOSED`:
   ```bash
   curl -s http://localhost:4000/health/components | jq '.components[] | select(.name | test("openrouter"))'
   ```

## Prevención
- Configurar al menos un provider de fallback en `provider_policies` para cada organización.
- Establecer monitoreo activo con alertas sobre el endpoint `GET /health/components`.
- Configurar el `CircuitBreakerService` con thresholds adecuados (por defecto: 5 fallos, 30s cooldown).
- Incluir health checks sintéticos cada 60s contra el endpoint del proveedor.
- Mantener actualizada la documentación de `provider_policies` con la estrategia de fallback.

## Escalamiento
- **5 min**: Si el circuit breaker no cierra automáticamente tras cooldown, escalar a Platform Engineering.
- **15 min**: Si el provider alternativo también falla, escalar a SRE Lead.
- **30 min**: Si ningún proveedor está disponible, declarar incidente mayor y notificar a stakeholders.
