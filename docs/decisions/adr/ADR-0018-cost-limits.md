# ADR-0018: Límites de costos y volumen de tareas para el MVP

**Estado:** Aceptado (MVP) — Ajustar límites antes de staging
**Fecha:** 2026-07-23
**Decisores:** Arquitecto Técnico (propone), Dirección (aprueba)
**Referencia:** D07 en `docs/decisions/pending-decisions.md`

## Contexto

La plataforma consume recursos pagados (modelos de IA via OpenRouter) y recursos compartidos (workers, sandboxes, almacenamiento). Sin límites, una organización o usuario podría consumir costos no presupuestados o degradar el servicio para otros.

## Problema

Definir la estrategia de límites inicial: sin límites (monitoreo), límite blando (alerta sin bloqueo), o límite duro (bloqueo automático).

## Alternativas consideradas

### A) Sin límites estrictos (monitoreo sin bloqueo)

| Criterio | Evaluación |
|---|---|
| **Riesgo de costo** | Alto: una tarea runaway puede consumir presupuesto mensual |
| **Flexibilidad** | Máxima: el usuario no se bloquea nunca |
| **Control** | Mínimo: solo alertas post-facto |

### B) Límite blando: alerta al alcanzar N% del presupuesto, bloqueo al 100%

| Criterio | Evaluación |
|---|---|
| **Riesgo de costo** | Medio: el usuario puede ignorar alertas hasta el bloqueo |
| **Experiencia** | Buena: alertas tempranas, bloqueo solo al límite |
| **Control** | Alto: configurable por organización/proyecto |

### C) Límite duro: bloqueo automático al alcanzar cualquier cuota

| Criterio | Evaluación |
|---|---|
| **Riesgo de costo** | Mínimo: control granular |
| **Experiencia** | Mala: tareas bloqueadas inesperadamente |
| **Control** | Máximo |

## Decisión

Se adopta **Alternativa B**: Límite blando con alertas escalonadas y bloqueo al 100%.

Razones:
- Presupuesto configurable por organización, proyecto, rol y período
- Alertas al 50%, 75%, 90% del presupuesto
- Bloqueo automático al alcanzar el límite
- Admin puede sobrescribir el bloqueo manualmente
- El sistema de presupuestos ya está implementado en `apps/api-orchestrator/src/modules/budgets/`

## Consecuencias

### Positivas
- Control de costos sin fricción innecesaria
- Alertas proactivas evitan bloqueos sorpresivos
- Admin tiene control total para excepciones

### Negativas
- Requiere configuración inicial de presupuestos por organización
- Ventana entre alerta y bloqueo puede generar consumo no previsto

## Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| Admin no configura presupuestos | Media | Alto | Presupuesto por defecto bajo ($100/mes por org) |
| Alerta ignorada hasta bloqueo | Media | Bajo | El bloqueo protege el costo; admin libera manualmente |

## Seguridad

Los límites se validan en backend (BudgetService.checkBudget()), no en frontend. Un usuario no puede bypassear límites manipulando el cliente.

## Costo

| Umbral de alerta | Acción |
|---|---|
| 50% | Email al administrador de la organización |
| 75% | Email + notificación en dashboard |
| 90% | Email + advertencia antes de cada tarea |
| 100% | Bloqueo de nuevas tareas. Admin puede liberar |

## Migración

Para organizaciones existentes sin presupuesto: se asigna el presupuesto por defecto ($100/mes). El admin debe configurarlo explícitamente.

## Rollback

Si el límite blando resulta insuficiente, migrar a límite duro (Alternativa C) requiere solo cambiar el threshold de bloqueo de 100% a N%.
