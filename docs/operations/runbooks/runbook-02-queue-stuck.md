# Runbook: Cola detenida

**Severidad:** High
**Propietario:** SRE / Backend Engineering
**Tiempo de respuesta:** 10 minutos

## Síntomas
- Tareas permanecen en estado `queued` por más de 30 minutos sin transicionar a `preparing`.
- El endpoint `GET /tasks` muestra acumulación de tareas sin procesar.
- Workers no reportan actividad en logs.
- Métricas de BullMQ muestran `waiting` count creciente y `active` count en cero.

## Diagnóstico
1. Verificar la longitud de la cola en Redis:
   ```bash
   docker exec inverai-redis redis-cli LLEN bull:inverai:tasks
   ```
   Un valor > 100 con cero `active` es señal de cola detenida.

2. Verificar el estado de los workers (jobs activos, delayed, failed):
   ```bash
   docker exec inverai-redis redis-cli KEYS "bull:inverai:*"
   ```

3. Verificar que el worker service está corriendo:
   ```bash
   docker ps --filter "name=inverai-pi-worker" --filter "name=inverai-hermes-agent"
   ```

4. Revisar logs del worker para errores:
   ```bash
   docker logs inverai-pi-worker --tail 100 2>&1 | grep -iE "error|fail|stuck|connection"
   docker logs inverai-hermes-agent --tail 100 2>&1 | grep -iE "error|fail|stuck"
   ```

5. Verificar conexión Redis desde los workers:
   ```bash
   docker exec inverai-pi-worker node -e "const Redis=require('ioredis');const r=new Redis('redis://redis:6379');r.ping().then(console.log).catch(console.error).finally(()=>r.quit())"
   ```

6. Verificar jobs en estado `failed` que puedan estar bloqueando:
   ```bash
   docker exec inverai-redis redis-cli --scan --pattern "bull:inverai:failed*"
   ```

## Mitigación inmediata
1. Reiniciar el worker service:
   ```bash
   docker compose -f infra/docker/docker-compose.yml restart hermes-agent pi-worker
   ```

2. Si el reinicio no resuelve, limpiar jobs muertos (stuck en active):
   ```bash
   # Listar jobs activos que no progresan
   docker exec inverai-redis redis-cli --scan --pattern "bull:inverai:active*"

   # Mover jobs stuck a failed para que puedan reintentarse
   # (requiere script de administración de BullMQ)
   docker exec inverai-api-orchestrator node -e "
   const { Queue } = require('bullmq');
   const queue = new Queue('inverai:tasks', { connection: { host: 'redis', port: 6379 } });
   queue.getActive().then(jobs => {
     jobs.forEach(j => {
       if (Date.now() - j.timestamp > 1800000) {
         console.log('Moving stuck job:', j.id);
         j.moveToFailed(new Error('Stuck job cleaned'), 'inverai-worker');
       }
     });
     queue.close();
   });
   "
   ```

3. Pausar y reanudar la cola para forzar reprocesamiento:
   ```bash
   docker exec inverai-redis redis-cli SET bull:inverai:tasks:paused 0
   ```

## Resolución
1. Verificar memoria Redis disponible:
   ```bash
   docker exec inverai-redis redis-cli INFO memory | grep -E "used_memory_human|maxmemory_human|evicted_keys"
   ```
   Si `used_memory` está cerca de `maxmemory` (256MB por defecto), Redis está rechazando escrituras.

2. Ajustar límite de memoria Redis en `infra/docker/docker-compose.yml`:
   ```yaml
   command: redis-server --appendonly yes --maxmemory 512mb --maxmemory-policy allkeys-lru
   ```

3. Verificar y ajustar concurrencia de workers en las variables de entorno:
   ```bash
   # Variables a revisar en .env o configuración de worker
   # BULLMQ_WORKER_CONCURRENCY=5  (default)
   # BULLMQ_LIMITER_MAX=10
   # BULLMQ_LIMITER_DURATION=1000
   ```

4. Si Redis está saturado, limpiar jobs completados antiguos:
   ```bash
   docker exec inverai-redis redis-cli --scan --pattern "bull:inverai:completed*" | \
     head -1000 | xargs -r docker exec -i inverai-redis redis-cli DEL
   ```

5. Verificar que los workers tienen acceso a la red `datos` (Redis):
   ```bash
   docker inspect inverai-pi-worker --format '{{.NetworkSettings.Networks}}' | grep inverai_datos
   ```

## Verificación
1. Confirmar que la cola está procesando:
   ```bash
   # Verificar cada 10s que LLEN disminuye
   watch -n 10 "docker exec inverai-redis redis-cli LLEN bull:inverai:tasks"
   ```

2. Verificar que workers reportan `active` jobs:
   ```bash
   docker logs inverai-pi-worker --tail 20 --follow
   ```

3. Crear una task de prueba y verificar que transiciona de `queued` → `preparing` → `running`:
   ```bash
   curl -X POST http://localhost:4000/tasks/test-queue \
     -H "Authorization: Bearer $ADMIN_JWT"
   ```

## Prevención
- Configurar alertas en `GET /health/components` cuando `bullmq` reporte cola > 50 jobs pendientes.
- Implementar métricas Prometheus para BullMQ: `bullmq_waiting_count`, `bullmq_active_count`, `bullmq_failed_count`.
- Ejecutar `docker logs` de workers periódicamente en dashboards de Grafana.
- Programar limpieza automática de jobs completados (> 7 días) en Redis.
- Health check de workers como dependencia en docker-compose:
  ```yaml
  healthcheck:
    test: ["CMD", "node", "-e", "require('ioredis')(process.env.REDIS_URL).ping().then(()=>process.exit(0)).catch(()=>process.exit(1))"]
    interval: 30s
    timeout: 10s
    retries: 3
  ```

## Escalamiento
- **10 min**: Si el reinicio de workers no resuelve, escalar a Backend Engineering.
- **20 min**: Si Redis tiene problemas de memoria/evicción, escalar a SRE / Database team.
- **30 min**: Si la cola sigue detenida sin causa identificada, escalar a Platform Engineering Lead.
