# ADR-0015: Rol de Pi en la plataforma MVP

**Estado:** Propuesto (pendiente aprobación dirección)
**Fecha:** 2026-07-23
**Decisores:** Arquitecto Técnico (propone), Dirección (aprueba)
**Referencia:** D02 en `docs/decisions/pending-decisions.md`

## Contexto

Pi Coding Agent es un worker de edición de código que puede ejecutar tareas de programación dentro de un sandbox. Hermes Agent (el orquestador principal) también puede ejecutar código por sí mismo. La pregunta es si Pi debe ser obligatorio, opcional, o solo una herramienta de prueba comparativa.

## Problema

Determinar el nivel de integración de Pi en el MVP para evitar dependencia innecesaria sin perder la capacidad de evaluar su performance frente a Hermes.

## Alternativas consideradas

### A) Pi como worker obligatorio — Hermes orquesta, Pi ejecuta código

| Criterio | Evaluación |
|---|---|
| **Complejidad** | Alta: requiere lock distribuido Hermes↔Pi, coordinación de worktree, RPC |
| **Resiliencia** | Baja: si Pi falla, la tarea falla aunque Hermes podría continuar |
| **Beneficio MVP** | Bajo: Hermes puede ejecutar código en el MVP |

### B) Pi como alternativa opcional — Hermes decide si usa Pi

| Criterio | Evaluación |
|---|---|
| **Complejidad** | Media: requiere RuntimeSelector con lógica de decisión |
| **Flexibilidad** | Alta: permite probar ambos sin acoplamiento |
| **Beneficio MVP** | Medio: útil para comparar calidad |

### C) Pi solo para pruebas comparativas — se mide calidad/costo/latencia entre Hermes y Pi

| Criterio | Evaluación |
|---|---|
| **Complejidad** | Baja: el benchmark runner ya existe (87 tests en benchmark.spec.ts) |
| **Riesgo** | Mínimo: Pi nunca bloquea el flujo productivo |
| **Dato duro** | Alto: permite decidir con métricas en lugar de opiniones |

## Decisión

Se adopta **Alternativa C**: Pi como herramienta exclusivamente de prueba comparativa durante el MVP.

Razones:
- El benchmark runner ya está implementado y probado (87 tests)
- Permite decidir con datos objetivos antes de comprometer arquitectura
- Hermes puede ejecutar código sin Pi, eliminando dependencia bloqueante
- Si los benchmarks muestran ventaja significativa de Pi, se puede promover vía ADR

## Consecuencias

### Positivas
- Cero riesgo de bloqueo por indisponibilidad de Pi
- Datos objetivos para decidir en Fase 2
- Sin necesidad de lock distribuido Hermes↔Pi en el MVP

### Negativas
- Duplicación temporal: mantener adaptador de Pi sin uso productivo
- Esfuerzo de benchmark que podría no traducirse en cambio arquitectónico

## Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| Benchmarks no concluyentes | Media | Bajo | Extender período de evaluación |
| Pi muestra ventaja pero no se adopta por inercia | Baja | Medio | ADR automático si métricas son claras |

## Seguridad

Pi se ejecuta en el mismo sandbox hardening que cualquier runtime: no-root, sin red, sin Docker socket, con allowlist de comandos. No hay riesgo adicional vs Hermes.

## Costo

Cero incremental: Pi ya está dockerizado y el benchmark runner existe. El costo operativo de ejecutar benchmarks es marginal.

## Migración

No aplica: Pi no está en flujo productivo.

## Rollback

Si se decide promover Pi a rol productivo, se requiere un ADR que detalle la integración con lock distribuido y RuntimeSelector.
