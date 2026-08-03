# Data Processing Agreements (DPA) — InverAI

**Fecha:** 2026-08-03
**Estado:** Pendiente de firma

## Proveedores que requieren DPA

| Proveedor | Datos procesados | DPA disponible | Estado |
|-----------|-----------------|----------------|--------|
| **OpenRouter** | Prompts, código fuente, contexto de conversaciones | https://openrouter.ai/privacy | Pendiente revisión |
| **Supabase** | Datos de usuario, conversaciones, requerimientos, auditoría | https://supabase.com/legal/dpa | Pendiente firma |
| **OpenAI** (vía OpenRouter) | Prompts y código (subprocesador de OpenRouter) | https://openai.com/policies/data-processing-addendum | Cubierto por DPA de OpenRouter |
| **Anthropic** (vía OpenRouter) | Prompts y código (subprocesador de OpenRouter) | https://www.anthropic.com/legal/data-processing-agreement | Cubierto por DPA de OpenRouter |

## Cláusulas mínimas requeridas

Todo DPA debe incluir:
1. **Limitación de propósito**: datos solo para proveer el servicio contratado, no para entrenar modelos
2. **Subprocesadores**: notificación previa de cambios en subprocesadores
3. **Transferencia internacional**: SCCs (Standard Contractual Clauses) para datos EU→US
4. **Notificación de brecha**: notificación en <72 horas de cualquier incidente de seguridad
5. **Eliminación**: eliminación certificada de datos al terminar el servicio
6. **Auditoría**: derecho a auditar o solicitar certificación SOC 2/ISO 27001

## OpenRouter — verificación específica

- OpenRouter actúa como gateway/router, no retiene prompts ni respuestas (según su política)
- Los modelos subyacentes (OpenAI, Anthropic) no usan datos de API para entrenamiento (zero data retention para API)
- Verificar: https://openrouter.ai/privacy#data-usage

## Supabase — verificación específica

- Supabase DPA estándar: https://supabase.com/legal/dpa
- Datos residen en la región seleccionada (configurable por organización)
- Cifrado en tránsito (TLS 1.3) y en reposo (AES-256)
- Backup diario con retención de 7 días (plan Pro)

## Acción requerida

- [ ] Revisar y firmar DPA de Supabase
- [ ] Confirmar política de retención de datos de OpenRouter por escrito
- [ ] Registrar DPAs firmados en `docs/compliance/signed/`
- [ ] Notificar a clientes sobre subprocesadores de datos (requerido por GDPR Art. 28)
