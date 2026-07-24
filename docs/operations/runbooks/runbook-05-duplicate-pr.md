# Runbook: PR duplicado

**Severidad:** Medium
**Propietario:** Backend Engineering
**Tiempo de respuesta:** 15 minutos

## Síntomas
- Dos o más Pull Requests con cambios idénticos en el mismo repositorio.
- Mismo `task_id` asociado a múltiples `pull_requests` en la base de datos.
- Revisores reportan confusión sobre cuál PR revisar.
- Ambos PRs comparten `branch` similar (ej. `agent/abc12345/20260101...`).
- Posible race condition: dos workers procesaron la misma task.

## Diagnóstico
1. Identificar PRs duplicados en la base de datos:
   ```sql
   SELECT task_id, COUNT(*) as pr_count, array_agg(github_pr_number) as pr_numbers
   FROM pull_requests
   WHERE status = 'open'
   GROUP BY task_id
   HAVING COUNT(*) > 1;
   ```

2. Comparar el diff de ambos PRs:
   ```bash
   gh pr diff <PR_NUMBER_1> --repo owner/repo > /tmp/pr1.diff
   gh pr diff <PR_NUMBER_2> --repo owner/repo > /tmp/pr2.diff
   diff /tmp/pr1.diff /tmp/pr2.diff
   ```
   Si son idénticos o casi idénticos, es un duplicado.

3. Verificar los metadatos de creación (audit_events):
   ```sql
   SELECT
     ae.action,
     ae.metadata,
     ae.created_at,
     ae.correlation_id
   FROM audit_events ae
   WHERE ae.task_id = '<TASK_ID>'
     AND ae.action LIKE '%step_14%'
   ORDER BY ae.created_at;
   ```
   Si hay dos eventos `agent_worker.step_14.completed` con timestamps cercanos, indica ejecución duplicada.

4. Revisar race condition en los agent runs:
   ```sql
   SELECT id, run_id, agent_type, status, started_at, finished_at
   FROM agent_runs
   WHERE task_id = '<TASK_ID>'
   ORDER BY started_at;
   ```
   Múltiples `agent_runs` en estado `completed` para la misma task indican ejecución concurrente no controlada.

## Mitigación inmediata
1. Cerrar el PR más reciente (sin review iniciado):
   ```bash
   gh pr close <PR_NUMBER_TO_CLOSE> --repo owner/repo
   ```

2. Si ambos PRs tienen actividad (comentarios, reviews), mantener el que ya tiene revisión humana iniciada.

3. Marcar el PR duplicado con un comentario explicativo:
   ```bash
   gh pr comment <PR_NUMBER_TO_CLOSE> --repo owner/repo \
     --body "**PR duplicado.** Este PR es idéntico a #<ORIGINAL_PR>. Cerrando a favor de #<ORIGINAL_PR>."
   ```

4. Eliminar el registro duplicado de la base de datos:
   ```sql
   -- Marcar como cerrado en lugar de eliminar para auditoría
   UPDATE pull_requests
   SET status = 'closed',
       body = body || E'\n\n---\n**CERRADO AUTOMÁTICAMENTE:** PR duplicado de #' || '<ORIGINAL_PR>'
   WHERE id = '<DUPLICATE_PR_ID>';
   ```

5. Matar la rama duplicada del PR cerrado:
   ```bash
   gh api -X DELETE /repos/owner/repo/git/refs/heads/<DUPLICATE_BRANCH>
   ```

## Resolución
1. Verificar la idempotency key en el `agent-worker`:
   - Revisar `agent-worker.service.ts:270-271`: cada ejecución genera un `runId` basado en `taskId + Date.now()`.
   - El problema ocurre si dos workers procesan la misma task simultáneamente.

2. Implementar lock distribuido en Redis ANTES de step 14 (PR creation):
   ```typescript
   // En agent-worker.service.ts, antes de step 14:
   const lockKey = `lock:pr:${taskId}`;
   const lock = await redis.set(lockKey, runId, 'NX', 'EX', 120);
   if (!lock) {
     throw new BadRequestException(`PR already being created for task ${taskId}`);
   }
   ```

3. Agregar constraint único en la base de datos:
   ```sql
   -- Ya existe task_id en pull_requests, pero no unique.
   -- Agregar índice único parcial para PRs abiertos:
   CREATE UNIQUE INDEX idx_pull_requests_one_open_per_task
     ON pull_requests (task_id)
     WHERE status = 'open';
   ```

4. Verificar que el worker usa `task.status` correctamente:
   - El worker debe verificar que la task está en estado `running` antes de crear el PR.
   - Una vez creado el PR, la task pasa a `delivering`.
   - Solo tasks en `running` deberían ser elegibles para creación de PR.

## Verificación
1. Confirmar que solo queda un PR abierto para la task:
   ```sql
   SELECT COUNT(*) FROM pull_requests
   WHERE task_id = '<TASK_ID>' AND status = 'open';
   -- Debe devolver 0 o 1
   ```

2. Verificar que el PR cerrado tiene el comentario de duplicado.

3. Confirmar que la rama duplicada fue eliminada del repositorio.

4. Ejecutar una task de prueba y verificar que solo se crea un PR:
   ```bash
   curl -X POST http://localhost:4000/tasks/test-pr-idempotency/execute \
     -H "Authorization: Bearer $ADMIN_JWT"
   ```

## Prevención
- Implementar el lock distribuido descrito en Resolución.
- Agregar el constraint `idx_pull_requests_one_open_per_task`.
- Validar en `agent-worker` que `task.status !== 'delivering'` antes de crear PR.
- Monitorear métrica `inverai_pr_duplicates_total` y alertar si > 0.
- Agregar health check que verifique `COUNT(*) > 1` en `pull_requests WHERE status='open' GROUP BY task_id`.

## Escalamiento
- **15 min**: Si ambos PRs tienen revisiones en curso, escalar a Tech Lead para decisión.
- **30 min**: Si el patrón de duplicados es recurrente (> 3 en una hora), escalar a Backend Engineering Lead.
