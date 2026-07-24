# Runbook: Sandbox bloqueado

**Severidad:** High
**Propietario:** SRE / Platform Engineering
**Tiempo de respuesta:** 10 minutos

## Síntomas
- Sandbox no arranca: tareas quedan en `preparing` sin transicionar a `running`.
- Errores en `agent-worker`: `"Sandbox creation failed"`, `"no space left on device"`, `"memory limit exceeded"`.
- Errores del sandbox-manager: `"Failed to create sandbox"`, `"OOMKilled"`, `"cannot allocate memory"`.
- Contenedores Docker acumulados con label `inverai.component=sandbox` en estado `exited`, `dead`, o `created`.

## Diagnóstico
1. Listar contenedores de sandbox activos y huérfanos:
   ```bash
   docker ps -a --filter "label=inverai.component=sandbox" --format "table {{.ID}}\t{{.Status}}\t{{.Labels}}"
   ```

2. Revisar espacio en disco del host:
   ```bash
   df -h /var/lib/docker
   df -h /workspace_temp  # si es un mount separado
   ```

3. Revisar logs del sandbox-manager:
   ```bash
   docker logs inverai-sandbox-manager --tail 200 2>&1 | grep -iE "error|fail|space|memory|limit|denied"
   ```

4. Inspeccionar un sandbox fallido para ver la causa:
   ```bash
   docker inspect <CONTAINER_ID> | jq '.[0].State'
   ```

5. Verificar el estado del sandbox-manager service:
   ```bash
   docker ps --filter "name=inverai-sandbox-manager"
   curl -s http://localhost:3001/health
   ```

6. Revisar logs del agente que intentó crear el sandbox:
   ```bash
   docker logs inverai-api-orchestrator --tail 200 2>&1 | grep -iE "sandbox|docker|container"
   ```

## Mitigación inmediata
1. Eliminar contenedores huérfanos (sandboxes que no fueron destruidos correctamente):
   ```bash
   # Listar contenedores huérfanos (sin sandbox-manager trackeándolos)
   docker ps -a --filter "label=inverai.component=sandbox" --filter "status=exited" --format "{{.ID}}" | \
     xargs -r docker rm -f

   docker ps -a --filter "label=inverai.component=sandbox" --filter "status=dead" --format "{{.ID}}" | \
     xargs -r docker rm -f
   ```

2. Si hay acumulación masiva, destruir todos los sandboxes de una organización:
   ```bash
   curl -X POST http://localhost:4000/admin/sandboxes/cleanup \
     -H "Content-Type: application/json" \
     -H "Authorization: Bearer $ADMIN_JWT" \
     -d '{"organizationId": "<ORG_ID>"}'
   ```

3. Reiniciar el sandbox-manager si está en estado degradado:
   ```bash
   docker compose -f infra/docker/docker-compose.yml restart sandbox-manager
   ```

4. Liberar espacio en disco:
   ```bash
   docker system prune -af --filter "label=inverai.component=sandbox"
   docker volume rm inverai_workspace_temp  # ¡PRECAUCIÓN! Elimina workspaces activos
   ```

## Resolución
1. Ajustar límites de sandbox en la configuración del `agent-worker` (`apps/api-orchestrator/src/modules/agent-worker/agent-worker.service.ts:316`):
   ```typescript
   limits: {
     maxCpuCores: 1,          // Reducir de 2 a 1
     maxMemoryMb: 1024,       // Reducir de 2048 a 1024
     maxDiskMb: 2560,         // Reducir de 5120 a 2560
     maxProcesses: 32,        // Reducir de 64 a 32
     maxTimeoutSeconds: 900,  // Reducir de 1800 a 900
     maxFilesToModify: 50,    // Reducir de 100 a 50
     maxLinesToModify: 2500,  // Reducir de 5000 a 2500
   },
   ```

2. Ajustar el tamaño del tmpfs del workspace en `services/sandbox-manager/src/sandbox-manager.service.ts:70`:
   ```typescript
   const DEFAULT_WORKSPACE_TMPFS = "rw,noexec,nosuid,size=256M";  // Reducir de 512M
   ```

3. Configurar un cron de limpieza de sandboxes huérfanos:
   ```bash
   # Agregar al docker-compose un servicio de limpieza periódica
   # o configurar un cron en el host:
   */15 * * * * docker ps -a --filter "label=inverai.component=sandbox" \
     --filter "status=exited" --format "{{.ID}}" | xargs -r docker rm -f
   ```

4. Verificar que `AutoRemove: true` está configurado en sandbox-manager (línea 77 del servicio — ya está).

5. Incrementar recursos del host Docker si es un problema de capacidad:
   - Aumentar disco de `/var/lib/docker`.
   - Agregar más RAM al host.

## Verificación
1. Intentar crear un sandbox de prueba manualmente:
   ```bash
   curl -X POST http://localhost:3001/sandboxes \
     -H "Content-Type: application/json" \
     -d '{
       "taskId": "test-001",
       "runId": "test-run-001",
       "organizationId": "test-org",
       "projectId": "test-proj",
       "worktreeId": "wt-test-001",
       "allowedCommands": ["ls", "cat"],
       "limits": {
         "maxCpuCores": 0.5,
         "maxMemoryMb": 256,
         "maxDiskMb": 512,
         "maxProcesses": 16,
         "maxTimeoutSeconds": 300,
         "maxFilesToModify": 10,
         "maxLinesToModify": 500
       },
       "networkEnabled": false
     }'
   ```

2. Confirmar que el sandbox se destruye automáticamente al finalizar una task:
   ```bash
   docker ps -a --filter "label=inverai.component=sandbox" | wc -l
   # Debería ser 0 o solo los activos en ejecución
   ```

3. Verificar health del sandbox-manager:
   ```bash
   curl -s http://localhost:3001/health
   ```

## Prevención
- Monitorear espacio en disco del host Docker y alertar al 80%.
- Monitorear cantidad de contenedores con label `inverai.component=sandbox` — si excede 50, alertar.
- Asegurar que `finally` en `agent-worker.service.ts:936-968` siempre ejecuta `destroySandbox`.
- Implementar TTL automático para sandboxes: si un sandbox existe > 2h, destruirlo.
- Documentar límites de sandbox por tipo de tarea en la configuración del proyecto.
- Agregar métricas Prometheus para sandbox: `inverai_sandbox_active_count`, `inverai_sandbox_create_failures`.

## Escalamiento
- **10 min**: Si `docker system prune` y reinicio no resuelven, escalar a SRE.
- **20 min**: Si el host Docker se queda sin recursos (disco/RAM), escalar a Infraestructura.
- **30 min**: Si los sandboxes no se crean en ningún host, declarar incidente y pausar ejecuciones.
