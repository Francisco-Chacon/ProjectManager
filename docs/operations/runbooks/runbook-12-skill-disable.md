# Runbook: Deshabilitación urgente de una skill

**Severidad:** High
**Propietario:** Security / Platform Engineering
**Tiempo de respuesta:** 5 minutos

## Síntomas
- Skill causando errores en tasks: fallos masivos al usar una skill específica.
- Comportamiento malicioso detectado: la skill ejecuta comandos no autorizados, accede a archivos fuera del workspace, o consume recursos excesivos.
- Alerta de seguridad del sistema de monitoreo sobre actividad anómala de una skill.
- Reporte de un reviewer sobre comportamiento inesperado de una skill.
- Violación de allowlist de comandos o red por parte de una skill.
- Skill intenta acceder a datos de otra organización.

## Diagnóstico
1. Identificar la skill problemática:
   ```bash
   curl -s http://localhost:4000/skills \
     -H "Authorization: Bearer $ADMIN_JWT" | jq '.[] | select(.status == "approved") | {id, name, status}'
   ```

2. Revisar logs de ejecuciones recientes con la skill:
   ```bash
   docker logs inverai-api-orchestrator --tail 500 2>&1 | grep -i "<SKILL_NAME>"
   docker logs inverai-hermes-agent --tail 500 2>&1 | grep -i "<SKILL_NAME>"
   ```

3. Revisar las task executions que usaron la skill:
   ```sql
   SELECT ar.id, ar.task_id, ar.status, ar.skills, ar.error, ar.started_at, ar.finished_at
   FROM agent_runs ar
   WHERE ar.skills::jsonb @> '["<SKILL_NAME>"]'::jsonb
     AND ar.started_at > NOW() - INTERVAL '24 hours'
   ORDER BY ar.started_at DESC
   LIMIT 20;
   ```

4. Verificar las herramientas y permisos de la skill:
   ```sql
   SELECT id, name, status, tools, permissions, created_by, reviewed_by, approved_by
   FROM skills
   WHERE name = '<SKILL_NAME>' AND status = 'approved';
   ```

5. Revisar el código fuente de la skill (si está en el repositorio):
   ```bash
   grep -rn "<SKILL_NAME>" packages/ services/ jobs/
   ```

6. Verificar audit_events relacionados:
   ```sql
   SELECT action, metadata, created_at
   FROM audit_events
   WHERE metadata::text LIKE '%<SKILL_NAME>%'
   ORDER BY created_at DESC
   LIMIT 20;
   ```

## Mitigación inmediata (MENOS DE 5 MINUTOS)
### Opción A: Deshabilitar vía API (recomendado)
```bash
# Esto detiene inmediatamente el uso de la skill en nuevas ejecuciones
curl -X POST http://localhost:4000/skills/<SKILL_ID>/disable \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ADMIN_JWT" \
  -d '{
    "reason": "URGENTE: Skill causando errores/comportamiento sospechoso. Deshabilitada por seguridad.",
    "disabledBy": "<ADMIN_USER_ID>"
  }'
```

### Opción B: Deshabilitar directamente en base de datos (si la API no responde)
```sql
UPDATE skills
SET status = 'disabled',
    updated_at = NOW()
WHERE id = '<SKILL_ID>';

-- También matar cualquier ejecución activa que use la skill
UPDATE agent_runs
SET status = 'failed',
    error = 'Skill disabled by administrator: security incident',
    finished_at = NOW()
WHERE status = 'running'
  AND skills::jsonb @> '["<SKILL_NAME>"]'::jsonb;
```

### Opción C: Si la skill es un paquete/archivo, bloquear a nivel runtime
```bash
# Si la skill es un archivo cargable, renombrar para que no se pueda cargar
docker exec inverai-api-orchestrator mv \
  /app/packages/skills/<SKILL_NAME>.ts \
  /app/packages/skills/<SKILL_NAME>.ts.DISABLED_$(date +%Y%m%d_%H%M%S)
```

## Verificación (post-deshabilitación)
1. Confirmar que la skill fue deshabilitada:
   ```bash
   curl -s http://localhost:4000/skills/<SKILL_ID> \
     -H "Authorization: Bearer $ADMIN_JWT" | jq '{id, name, status}'
   # status debe ser "disabled"
   ```

2. Intentar usar la skill en una task — debe ser RECHAZADA:
   ```bash
   curl -X POST http://localhost:4000/tasks \
     -H "Content-Type: application/json" \
     -H "Authorization: Bearer $ADMIN_JWT" \
     -d '{
       "type": "verification",
       "projectId": "<PROJECT_ID>",
       "repositoryId": "<REPO_ID>",
       "description": "Test skill disable enforcement",
       "config": {
         "skills": ["<SKILL_NAME>"]
       }
     }' | jq .
   # Debe devolver error: "Skill <SKILL_NAME> is disabled"
   ```

3. Verificar que no hay agent_runs activos usando la skill:
   ```sql
   SELECT COUNT(*) FROM agent_runs
   WHERE status = 'running'
     AND skills::jsonb @> '["<SKILL_NAME>"]'::jsonb;
   -- Debe devolver 0
   ```

4. Revisar logs que confirmen el bloqueo:
   ```bash
   docker logs inverai-api-orchestrator --tail 50 2>&1 | grep -i "skill.*disabled"
   ```

5. Verificar que las tasks existentes que NO usan la skill no fueron afectadas:
   ```sql
   SELECT status, COUNT(*) FROM tasks
   WHERE status = 'failed'
     AND updated_at > NOW() - INTERVAL '10 minutes'
   GROUP BY status;
   -- No debe haber un spike de failed tasks no relacionados
   ```

## Rollback (si fue falsa alarma)
Si se determina que la skill fue deshabilitada por error:

```bash
# 1. Revisar el motivo original de deshabilitación
curl -s http://localhost:4000/skills/<SKILL_ID> \
  -H "Authorization: Bearer $ADMIN_JWT" | jq '.metadata'

# 2. Crear un nuevo approval (la skill requiere re-aprobación después de disable)
curl -X POST http://localhost:4000/skills/<SKILL_ID>/submit-for-review \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ADMIN_JWT" \
  -d '{
    "reason": "Falsa alarma — skill fue deshabilitada por error. Revisar y re-aprobar.",
    "submittedBy": "<ADMIN_USER_ID>"
  }'

# 3. Un reviewer (puede ser otro admin) debe aprobar:
curl -X POST http://localhost:4000/skills/<SKILL_ID>/approve \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $REVIEWER_JWT" \
  -d '{
    "reviewNotes": "Skill verificada después de falsa alarma. Sin comportamiento malicioso detectado. Re-aprobada.",
    "approvedBy": "<REVIEWER_ID>"
  }'

# 4. Verificar que vuelve a estado "approved"
curl -s http://localhost:4000/skills/<SKILL_ID> \
  -H "Authorization: Bearer $ADMIN_JWT" | jq '{id, name, status}'
# status debe ser "approved"
```

**IMPORTANTE**: La skill NO vuelve a `approved` automáticamente. El proceso de re-aprobación es obligatorio y requiere:
1. Nueva revisión de código
2. Verificación de herramientas y permisos
3. Aprobación por reviewer autorizado
4. Registro en audit log

## Análisis post-incidente
1. Documentar en un ADR por qué la skill fue deshabilitada:
   ```markdown
   # ADR-XXX: Deshabilitación de skill <SKILL_NAME>
   - Fecha: 2026-07-21
   - Skill: <SKILL_NAME> v<X>
   - Motivo: [Comportamiento malicioso / Errores / Seguridad]
   - Evidencia: [Logs, audit_events, screenshots]
   - Decisión: Deshabilitada permanentemente / Re-aprobada tras corrección
   - Lecciones aprendidas: [Qué falló en el review/test antes de aprobar]
   ```

2. Si fue por comportamiento malicioso, investigar:
   - Quién creó la skill (`created_by`).
   - Quién la revisó y aprobó (`reviewed_by`, `approved_by`).
   - Si hay otras skills del mismo autor con problemas similares.
   - Si el comportamiento malicioso fue intencional o un bug.

3. Agregar tests de regresión para detectar este comportamiento en futuras skills.

## Prevención
- Toda skill en estado `draft` o `review` debe pasar por:
  1. Revisión de código (PR con review obligatorio).
  2. Análisis estático (Semgrep, ESLint).
  3. Pruebas en sandbox aislado.
  4. Verificación de allowlist de comandos y permisos.
  5. Aprobación por al menos un reviewer autorizado.
- Skills en `approved` deben ser monitoreadas activamente (logs, métricas).
- Implementar rate limiting y circuit breaking para skills individuales.
- Mantener lista actualizada de skills y sus estados en `docs/operations/skills-registry.md`.
- Auditoría periódica: revisar skills `approved` cada 90 días.

## Escalamiento
- **5 min**: Deshabilitar la skill. Si no se puede vía API, usar SQL directo.
- **15 min**: Si la skill causó daños (archivos modificados, PRs incorrectos), escalar a Platform Engineering para remediación.
- **30 min**: Si se sospecha intención maliciosa, escalar a Security Lead y activar protocolo de incidente de seguridad.
- **60 min**: Si hay múltiples skills sospechosas, pausar todas las ejecuciones hasta revisión completa.
