# ADR-0019: Política de retención y eliminación de datos

**Estado:** Aceptado (MVP) — Validar con compliance antes de staging
**Fecha:** 2026-07-23
**Decisores:** Arquitecto Técnico (propone), Dirección + Compliance (aprueban)
**Referencia:** D09 en `docs/decisions/pending-decisions.md`

## Contexto

La plataforma acumula conversaciones, memorias, artefactos de ejecución, logs y registros de auditoría. Sin una política de retención, los costos de almacenamiento crecen indefinidamente y se acumulan datos obsoletos que degradan la calidad del RAG.

## Problema

Definir plazos de retención por tipo de dato que balanceen: utilidad operativa, cumplimiento normativo, y costo de almacenamiento.

## Alternativas consideradas

### A) Sin política (todo indefinido)

| Criterio | Evaluación |
|---|---|
| **Costo** | Creciente sin límite |
| **Compliance** | Puede violar regulaciones (GDPR, RGPD) |
| **RAG** | Datos obsoletos degradan recuperación |

### B) Por defecto con eliminación manual

| Criterio | Evaluación |
|---|---|
| **Control** | Manual: depende de acción humana |
| **Riesgo** | Medio: datos obsoletos se acumulan si nadie elimina |

### C) Políticas por tipo de dato (lo más completo)

| Criterio | Evaluación |
|---|---|
| **Control** | Granular y automático |
| **Compliance** | Alineado con regulaciones |
| **Costo** | Predecible |

## Decisión

Se adopta **Alternativa C**: Políticas de retención diferenciadas por tipo de dato con eliminación automática.

Razones:
- El schema ya incluye `retention_policies` (según compliance report)
- Permite cumplir con GDPR/RGPD (derecho al olvido)
- Evita degradación del RAG por datos obsoletos
- Costos de almacenamiento predecibles

Políticas definidas:

| Tipo de dato | Retención | Eliminación |
|---|---|---|
| Conversaciones activas | 90 días | Soft delete → purge a los 30 días |
| Memorias aprobadas | 1 año | Revisión trimestral, archive automático |
| Memorias no aprobadas | 30 días | Eliminación automática |
| Artefactos de ejecución (logs, PRs) | 6 meses | Comprimido → purge a los 12 meses |
| Auditoría (audit_events) | 2 años | Append-only, purge programado |
| Métricas y trazas | 90 días | Rolling window |
| Skills en draft/review | 6 meses sin actividad | Archive automático |

## Consecuencias

### Positivas
- Cumplimiento normativo (GDPR, RGPD)
- Costos de almacenamiento predecibles
- RAG alimentado solo con datos vigentes y relevantes

### Negativas
- Complejidad de implementar purge automático en jobs programados
- Pérdida potencial de datos útiles si la política es muy agresiva

## Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| Política muy agresiva elimina datos útiles | Media | Medio | Período de gracia antes de purge definitivo |
| Política muy laxa no reduce costos | Baja | Bajo | Revisión trimestral de políticas |
| Usuario solicita restauración post-purge | Baja | Alto | No es posible por diseño; notificar al eliminar |

## Seguridad

La eliminación verificable (DeletionProof en schema) garantiza que los datos se eliminan realmente. Los backups tienen retención separada y no exponen datos eliminados.

## Costo

Almacenamiento predecible: el purge automático evita crecimiento infinito. El job de purge se ejecuta semanalmente como parte de los jobs de mantenimiento.

## Migración

Para datos existentes sin política: aplicar política por defecto según tipo de dato. Notificar a administradores antes del primer purge.

## Rollback

Si una política resulta demasiado agresiva, se extiende el período de retención y los datos en período de gracia se recuperan.
