# ADR-0010: Hermes Agent como runtime piloto

**Fecha:** 2026-08-08  
**Autor:** InverAI Platform Team  
**Estado:** Aprobado

## Contexto

La plataforma necesita un runtime de agente funcional para el piloto. El spec (sección 11) prevé múltiples runtimes: OpenCode como principal, Hermes y Pi como opcionales. El `opencode-runtime` está implementado como stub (`runtime.service.ts:113-137`) — devuelve resultados falsos sin ejecutar un agente real.

El servicio `hermes-agent` ya:
- Ejecuta `opencode` CLI como subproceso real (`hermes-agent/src/index.ts:376`)
- Implementa endpoints `/execute`, `/status`, `/cancel`, `/health`
- Corre en contenedor Docker con hardening (`read_only`, `cap_drop: ALL`, `security_opt: no-new-privileges`)
- Tiene workspace temporal aislado, limpieza automática y persistencia de estado (`/data/hermes-tasks.json`)

## Decisión

**Hermes Agent será el runtime por defecto del piloto**, reemplazando el stub de `opencode-runtime`.

Cambios realizados:
1. `services/hermes-agent/Dockerfile.dev` + `Dockerfile`: se agrega `npm install -g @opencode/cli` a la imagen.
2. `apps/api-orchestrator/src/modules/task-orchestrator/task-orchestrator.service.ts:328`: default `agentRuntime` cambia de `"opencode"` a `"hermes"`.
3. `packages/agent-runtime-adapters/src/hermes.adapter.ts:15`: puerto por defecto corregido de `8080` → `5001`.
4. `infra/docker/docker-compose.yml`: se agrega `HERMES_AGENT_URL=http://hermes-agent:5001` al api-orchestrator.

## Alternativas consideradas

| Alternativa | Razón de rechazo |
|---|---|
| Completar `opencode-runtime` con sandbox por tarea | Requiere construir imagen con `@opencode/cli`, integrar `SandboxManager`, probar sandbox efímero. ~2-3 días de trabajo. Se hará en etapa de hardening pre-producción. |
| Usar Pi como runtime | Pi requiere locking explícito de worktree y es menos maduro que hermes-agent. |
| Dejar el stub | No permite validar el pipeline end-to-end. |

## Consecuencias

**Positivas:**
- Pipeline real funcionando: rama → agente ejecuta → archivos → commit → PR.
- Hermes-agent ya está en el spec como adaptador opcional válido.
- Fallback: si `@opencode/cli` no está disponible, hermes-agent degrada a análisis básico del repo (mejor que el stub).

**Riesgos:**
- El hardening actual de hermes-agent es por contenedor (no por tarea). Las tareas comparten el mismo filesystem de solo lectura. Esto es aceptable para piloto, no para producción con repositorios críticos.
- La imagen de hermes-agent debe reconstruirse tras cada cambio en `@opencode/cli`.
- Timeout fijado en 600s por task. Tareas muy largas pueden fallar.

**Deuda técnica:**
- Migrar a sandbox por tarea (`opencode-runtime` + `SandboxManager`) antes de producción.
- Agregar métricas de tiempo de ejecución del agente.
- Validar el output del agente contra el contrato `TaskResult`.

## Rollback

Revertir el commit y restaurar `agentRuntime` default a `"opencode"` (vuelve al stub). No hay migración de datos.

## Referencias

- Spec sección 11 (OpenCode, Hermes, Pi)
- Spec sección 13 (Sandbox y ejecución)
- ADR-0007 (Estrategia de sandbox)
