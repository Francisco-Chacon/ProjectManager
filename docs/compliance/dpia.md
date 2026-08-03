# Data Protection Impact Assessment (DPIA) — InverAI

**Fecha:** 2026-08-03
**Alcance:** MVP — Plataforma de desarrollo asistido por IA

## 1. Descripción del procesamiento

La plataforma InverAI procesa los siguientes datos personales y sensibles:
- **Datos de cuenta**: email, nombre, roles (almacenados en PostgreSQL/Supabase)
- **Contenido de conversaciones**: mensajes entre usuarios y la IA (incluyendo requerimientos de negocio)
- **Código fuente**: repositorios de clientes procesados por agentes de IA
- **Documentos adjuntos**: archivos subidos por usuarios (imágenes, PDFs, documentos)
- **Registros de auditoría**: acciones de usuarios, decisiones, aprobaciones

## 2. Flujo de datos

```
Usuario → Frontend (Next.js) → API (NestJS) → PostgreSQL (datos propios)
                                              → OpenRouter → OpenAI/Anthropic (prompts + código)
                                              → Supabase Storage (archivos)
                                              → Sandbox Docker (código temporal)
```

## 3. Evaluación de necesidad y proporcionalidad

| Dato | Necesidad | Proporcionalidad |
|------|-----------|-----------------|
| Email + nombre | Autenticación y notificaciones | Mínimo necesario |
| Conversaciones | Funcionalidad core (requerimientos) | Esencial |
| Código fuente | Ejecución de tareas del agente | Esencial para el servicio |
| Adjuntos | Evidencia para requerimientos | Opcional, usuario decide |
| Auditoría | Cumplimiento, seguridad, no repudio | Requerido por la spec |

## 4. Evaluación de riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|--------|-------------|---------|-----------|
| Código propietario enviado a proveedor IA externo | Alta | Alto | ADR-0016 limita datos a repositorios no críticos en MVP; clasificación de datos |
| Datos personales en prompts a OpenAI | Media | Alto | SafetyService redacta patrones de PII; modelo local como alternativa (ADR-0022) |
| Fuga entre organizaciones | Baja | Crítico | RLS, Guards multi-capa, tests cross-org |
| Acceso no autorizado a storage | Baja | Alto | URLs firmadas, cifrado, políticas IAM |
| Brecha de seguridad en Supabase | Baja | Crítico | Supabase managed service; backups propios; plan de migración |

## 5. Medidas de mitigación

- **Cifrado**: TLS en tránsito, cifrado en reposo para datos confidenciales/restringidos
- **Mínimo privilegio**: RBAC + ABAC + RLS; tokens efímeros para GitHub y proveedores IA
- **Redacción de secretos**: Pino serializers redactan campos sensibles en logs
- **Sandbox**: código ejecutado en contenedores efímeros sin acceso a datos de plataforma
- **Clasificación de datos**: 4 niveles con controles por nivel
- **Eliminación verificable**: runbook-11 con período de gracia y verificación de ceros
- **Proveedores**: OpenRouter como gateway; datos no retenidos por OpenAI para API (según política)

## 6. Consulta con DPO

Pendiente. Este DPIA debe ser revisado por el DPO de la organización antes de procesar datos personales reales.

## 7. Conclusión

El riesgo residual es **medio** para el MVP con repositorios no críticos. Antes de staging con datos reales de clientes, se requiere:
- Aprobación del DPO
- DPAs firmados con OpenRouter y Supabase
- Clasificación de datos actualizada con mapeo GDPR
- Modelo local verificado para datos sensibles
