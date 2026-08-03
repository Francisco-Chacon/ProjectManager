# ADR-0021: Alcance de datos para SkillOpt

**Estado:** Aceptado (MVP) — SkillOpt solo offline, sin datos productivos
**Fecha:** 2026-07-23
**Decisores:** Arquitecto Técnico (propone), Dirección + Seguridad (aprueban)
**Referencia:** D11 en `docs/decisions/pending-decisions.md`

## Contexto

SkillOpt optimiza skills mediante ciclos de ejecución/evaluación offline. Para generar skills candidatas útiles, necesita datos reales de ejecuciones anteriores. Sin embargo, estos datos pueden contener código propietario, secretos o información sensible.

## Problema

Determinar qué datos puede usar SkillOpt para entrenar y evaluar skills candidatas sin comprometer la seguridad ni la propiedad intelectual.

## Alternativas consideradas

### A) Solo datos sintéticos

| Criterio | Evaluación |
|---|---|
| **Utilidad** | Baja: skills optimizadas con datos sintéticos generalizan mal a código real |
| **Seguridad** | Máxima: cero riesgo de fuga |
| **Valor** | Mínimo: no mejora skills reales |

### B) Datos anonimizados de repositorios piloto con aprobación explícita

| Criterio | Evaluación |
|---|---|
| **Utilidad** | Alta: skills relevantes para el dominio real |
| **Seguridad** | Alta: anonimización obligatoria + aprobación por repo |
| **Valor** | Alto: mejora medible en calidad de skills |

### C) Todas las ejecuciones anonimizadas

| Criterio | Evaluación |
|---|---|
| **Cobertura** | Máxima: todos los datos disponibles |
| **Riesgo** | Alto: error de anonimización puede exponer datos sensibles |
| **Control** | Bajo: sin aprobación granular |

## Decisión

Se adopta **Alternativa B**: Datos anonimizados de repositorios piloto con aprobación explícita del administrador del repositorio.

Razones:
- Balance óptimo entre utilidad y seguridad
- Cada repositorio requiere aprobación explícita para contribuir datos a SkillOpt
- La anonimización ya está implementada en skillopt.service.ts (PII detection + secret detection)
- El administrador puede revocar la aprobación en cualquier momento

## Consecuencias

### Positivas
- Skills optimizadas con datos reales del dominio
- Control granular repositorio por repositorio
- Proceso auditable: qué repositorios contribuyeron a cada skill

### Negativas
- Menor volumen de datos que Alternativa C (más lento converger)
- Carga administrativa: aprobar/revocar contribución de cada repo

## Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| Anonimización falla y expone secreto | Baja | Alto | Doble validación: automática (skillopt.service) + revisión humana antes de publicar skill |
| Admin aprueba repo sin verificar contenido | Media | Medio | Checkbox de confirmación: "He verificado que el repo no contiene datos sensibles" |

## Seguridad

SkillOpt se ejecuta exclusivamente en entorno offline, sin credenciales productivas. Los datos anonimizados se almacenan separados de los datos fuente. La anonimización elimina: tokens, API keys, passwords, URLs internas, nombres de persona, y datos de configuración local.

## Costo

Sin costo incremental: la anonimización ya está implementada. El almacenamiento de datos anonimizados es marginal.

## Migración

Para repositorios existentes: requieren aprobación explícita del admin. Por defecto, ningún repo contribuye datos a SkillOpt.

## Rollback

Si se detecta un incidente de datos, se revocan todas las aprobaciones y se purgan los datos anonimizados. La próxima ejecución de SkillOpt comienza desde cero.
