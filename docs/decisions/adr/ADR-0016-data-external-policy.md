# ADR-0016: Política de datos enviados a proveedores externos

**Estado:** Aceptado (MVP) — Revisar antes de staging con datos sensibles
**Fecha:** 2026-07-23
**Decisores:** Arquitecto Técnico (propone), Dirección + Seguridad (aprueban)
**Referencia:** D05 en `docs/decisions/pending-decisions.md`

## Contexto

La plataforma envía prompts, código y contexto a proveedores externos (OpenRouter, OpenAI, Anthropic) para ejecutar tareas de IA. Estos datos pueden incluir código propietario, conversaciones internas, requerimientos de negocio y documentos sensibles.

## Problema

Definir qué tipo de datos pueden enviarse a proveedores externos sin comprometer la propiedad intelectual, secretos comerciales o datos personales de clientes.

## Alternativas consideradas

### A) Solo repositorios piloto no críticos

| Criterio | Evaluación |
|---|---|
| **Seguridad** | Alta: datos no sensibles, aprobación explícita por repositorio |
| **Velocidad** | Alta: arranque inmediato con repositorios de prueba |
| **Limitación** | Media: no se puede escalar sin revisión |

### B) Cualquier repositorio autorizado

| Criterio | Evaluación |
|---|---|
| **Riesgo** | Alto: datos productivos podrían filtrarse en training data del proveedor |
| **Flexibilidad** | Alta: sin restricción de contenido |
| **Cumplimiento** | Bajo: difícil auditar qué datos se enviaron |

### C) Solo prompts y código sintético

| Criterio | Evaluación |
|---|---|
| **Utilidad** | Baja: no permite probar con código real |
| **Seguridad** | Máxima: cero riesgo de fuga |
| **Valor MVP** | Mínimo: no se puede validar el flujo real |

## Decisión

Se adopta **Alternativa A**: Solo repositorios piloto no críticos, con clasificación explícita según `docs/security/data-classification.md`.

Razones:
- Permite validar el flujo completo con código real no sensible
- La clasificación de datos (`data-classification.md`) ya define qué repositorios califican
- Cada repositorio requiere aprobación explícita del administrador
- Sentido común: no puedes probar un asistente de código sin código real

## Consecuencias

### Positivas
- Validación real del flujo desde el día uno
- Control granular por repositorio
- Alineado con el modelo de amenazas (threat-model.md)

### Negativas
- Repositorios con datos sensibles no pueden participar hasta tener Vault + modelo local (post-MVP)
- Requiere que el administrador clasifique cada repositorio al habilitarlo

## Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| Repositorio clasificado como no crítico que contiene datos sensibles | Media | Alto | Revisión humana + clasificación explícita por admin |
| Proveedor externo usa datos para training | Baja | Alto | Verificar TOS de cada proveedor; OpenRouter no entrena con datos de cliente |

## Seguridad

La clasificación de datos se audita. Cualquier envío a proveedor externo se registra en audit_events con referencia al repositorio y su clasificación. Si un repositorio reclasificado como crítico intenta enviar datos, el sistema lo bloquea.

## Costo

Sin costo incremental: la clasificación ya está definida; solo requiere acción administrativa al habilitar repos.

## Migración

Para repositorios existentes sin clasificación: se requiere clasificación explícita antes de habilitar.

## Rollback

Si se descubre fuga de datos, se revierten las clasificaciones y se migra a modelo local (Alternativa C de D14).
