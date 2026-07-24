# ADR-0017: Proveedores de IA autorizados para el MVP

**Estado:** Propuesto (pendiente aprobación dirección + arquitecto)
**Fecha:** 2026-07-23
**Decisores:** Arquitecto Técnico (propone), Dirección (aprueba)
**Referencia:** D06 en `docs/decisions/pending-decisions.md`

## Contexto

La plataforma utiliza ModelProviderPort para abstraer proveedores de IA. Actualmente existen adaptadores para OpenRouter, OpenAI directo y modelo local (Ollama). Se debe decidir qué proveedores se autorizan en el MVP.

## Problema

Elegir los proveedores que balanceen: velocidad de integración, calidad de modelos, costo, y seguridad de datos.

## Alternativas consideradas

### A) Solo OpenRouter como gateway

| Criterio | Evaluación |
|---|---|
| **Integración** | Inmediata: adaptador ya implementado y probado |
| **Flexibilidad** | Alta: acceso a OpenAI, Anthropic, Google, Meta, Mistral desde una API |
| **Costo** | Pago por uso, facturación consolidada |
| **Seguridad** | OpenRouter no entrena con datos de cliente (según TOS) |

### B) OpenRouter + proveedor directo (OpenAI o Anthropic)

| Criterio | Evaluación |
|---|---|
| **Complejidad** | Media: mantener dos adaptadores, dos facturaciones, dos claves |
| **Resiliencia** | Alta: fallback directo si OpenRouter cae |
| **Costo** | Mayor: dos cuentas, mínimo compromiso en cada una |

### C) OpenRouter + modelo local (Ollama)

| Criterio | Evaluación |
|---|---|
| **Complejidad** | Alta: requiere GPU, orquestación de modelo local, almacenamiento de pesos |
| **Seguridad** | Máxima: datos nunca salen de la red |
| **Costo** | Alto inicial (hardware), bajo operativo |
| **Calidad** | Inferior: modelos locales (7B-70B) vs modelos cloud (GPT-4, Claude 3.5) |

## Decisión

Se adopta **Alternativa A**: OpenRouter como único gateway de IA para el MVP.

Razones:
- Un solo adapter, una sola API key, una sola factura
- Acceso a todos los modelos relevantes (GPT-4, Claude, Gemini, Llama, Mistral)
- Fallback entre modelos dentro del mismo proveedor
- OpenRouter no entrena con datos de cliente
- ModelProviderPort permite agregar más proveedores sin cambios en lógica de negocio

## Consecuencias

### Positivas
- Menor complejidad operativa
- Facturación consolidada
- Flexibilidad para cambiar de modelo sin cambiar de proveedor

### Negativas
- Dependencia de un solo gateway (single point of failure)
- Sin capacidad de procesamiento local para datos sensibles (se aborda en ADR-0018/D14)

## Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| OpenRouter sufre outage | Baja | Alto | RuntimeSelector con fallback a proveedor directo (adaptador existe) |
| OpenRouter cambia precios | Media | Medio | ModelProviderPort permite migrar sin cambios de código |
| Latencia adicional por gateway | Baja | Bajo | OpenRouter tiene latencia comparable a conexión directa |

## Seguridad

OpenRouter no almacena prompts ni entrenamiento con datos de cliente. Las API keys se almacenan en SecretManagerPort (env en dev, Vault en staging). Nunca se exponen al frontend.

## Costo

| Componente | Estimación MVP |
|---|---|
| OpenRouter (pay-per-use) | ~$50-200/mes según volumen |
| Sin costo de GPU local | $0 |
| Sin mínimo mensual | $0 |

## Migración

No aplica: es la decisión inicial de proveedores.

## Rollback

Migrar a Alternativa B o C requiere: (1) implementar adaptador adicional (ya existe para OpenAI), (2) configurar API key en SecretManagerPort, (3) actualizar RuntimeSelector. Sin cambios en lógica de negocio.
