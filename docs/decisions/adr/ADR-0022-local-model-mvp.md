# ADR-0022: Modelo local para el MVP

**Estado:** Aceptado (MVP) — Modelo local opcional, no requerido para piloto
**Fecha:** 2026-07-23
**Decisores:** Arquitecto Técnico (propone), Dirección + Seguridad (aprueban)
**Referencia:** D14 en `docs/decisions/pending-decisions.md`

## Contexto

La arquitectura incluye ModelProviderPort con soporte para modelos locales (Ollama). La especificación de datos (ADR-0016) limita los repositorios piloto a no críticos. Si hubiera datos sensibles que no pueden enviarse a proveedores externos, un modelo local sería la alternativa.

## Problema

Determinar si el MVP requiere un modelo local o si los proveedores externos (OpenRouter) son suficientes para el alcance del piloto.

## Alternativas consideradas

### A) Solo proveedores externos (OpenRouter)

| Criterio | Evaluación |
|---|---|
| **Costo** | Bajo: pago por uso, sin GPU |
| **Calidad** | Máxima: acceso a GPT-4, Claude 3.5, Gemini |
| **Complejidad** | Mínima: sin orquestación de modelo local |
| **Limitación** | No apto para datos de clasificación crítica |

### B) Modelo local incluido para datos sensibles

| Criterio | Evaluación |
|---|---|
| **Cobertura** | Completa: datos sensibles y no sensibles |
| **Costo** | Alto: GPU ($5-10K), mantenimiento, electricidad |
| **Calidad** | Inferior: Llama 3 70B < GPT-4 para código |
| **Complejidad** | Alta: orquestación, almacenamiento de pesos, actualizaciones |

### C) Sin modelo local; datos sensibles no se procesan

| Criterio | Evaluación |
|---|---|
| **Simplicidad** | Máxima |
| **Limitación** | Datos sensibles fuera del alcance del MVP |
| **Riesgo** | Mínimo: no se procesa lo que no se debe |

## Decisión

Se adopta **Alternativa A**: Solo proveedores externos (OpenRouter) para el MVP.

Razones:
- Todos los repositorios piloto son no críticos por política (ADR-0016)
- La calidad de modelos cloud supera significativamente a modelos locales
- El costo de GPU para modelo local no se justifica en el MVP
- La arquitectura está preparada (ModelProviderPort) para agregar modelo local post-MVP sin cambios en lógica de negocio
- Si surge la necesidad durante el piloto, se puede activar con un ADR específico

## Consecuencias

### Positivas
- Menor complejidad operativa y de infraestructura
- Mejor calidad de generación de código
- Sin inversión en hardware

### Negativas
- Datos de clasificación crítica no pueden procesarse
- Dependencia de conectividad a internet para operar

## Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| Repositorio crítico necesita ser procesado durante el piloto | Media | Medio | Clasificar como no crítico si es posible, o posponer |
| Outage de OpenRouter | Baja | Alto | Fallback a proveedor directo (adaptador existe) |
| Costos de API superan estimación | Baja | Medio | BudgetService bloquea al alcanzar límite configurado |

## Seguridad

Los datos enviados a OpenRouter están limitados a repositorios clasificados como no críticos (ADR-0016). Para datos críticos, se requeriría modelo local (post-MVP).

## Costo

| Componente | Estimación MVP (3 meses) |
|---|---|
| OpenRouter | $50-200/mes |
| GPU (evitada) | $0 |
| Total | $50-200/mes |

## Migración

Si durante el piloto surge la necesidad de procesar datos críticos:
1. Implementar adaptador Ollama (70% del trabajo está en ModelProviderPort)
2. Configurar ruteo por clasificación de datos
3. El RuntimeSelector elige modelo local para datos críticos, OpenRouter para no críticos

## Rollback

Si el modelo local se implementa y resulta inviable, se revierte a solo OpenRouter sin cambios en lógica de negocio.
