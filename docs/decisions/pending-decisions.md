# Decisiones Pendientes

## Estado actual
Última revisión: 2026-07-23

Se han creado 22 ADRs cubriendo todas las decisiones tecnológicas del proyecto.
A continuación se listan aquellas que requieren aprobación formal de dirección
antes del pase a producción.

| ID | Título | Estado | Riesgo si no se aprueba |
|----|--------|--------|------------------------|
| ADR-0016 | Política de datos enviados a proveedores de IA | **Pendiente aprobación** | Exposición de datos sensibles a terceros sin consentimiento explícito |
| ADR-0017 | Mecanismo de costos y presupuestos | **Pendiente aprobación** | Riesgo de costos no controlados en proveedores de IA |
| ADR-0018 | Política de retención de datos | **Pendiente aprobación** | Posible incumplimiento regulatorio (GDPR, RGPD) |
| ADR-0019 | Estrategia de redes Docker y aislamiento | **Aceptada** | — |
| ADR-0020 | Implementación de SkillOpt como proceso offline | **Pendiente aprobación** | Skills no autorizadas podrían ejecutarse en producción |
| ADR-0021 | Modelo de datos para skills y herramientas | **Pendiente aprobación** | Skills sin trazabilidad completa |
| ADR-0022 | Arquitectura de modelo local (vLLM / Ollama) | **Pendiente aprobación** | Dependencia exclusiva de proveedores cloud sin fallback local |

## Recomendación

Aprobar ADR-0019 (ya aceptado técnicamente). Para el resto, se recomienda:

1. **ADR-0016**: Establecer que solo se envían fragmentos de código autorizados y metadatos
   no sensibles. El usuario debe consentir explícitamente por proyecto.
2. **ADR-0017**: Implementar topes duros (hard caps) a nivel organización + notificación
   al 80% del presupuesto.
3. **ADR-0018**: Retención por defecto de 90 días para memorias operativas, 365 para
   auditoría. El usuario puede solicitar eliminación anticipada.
4. **ADR-0020**: SkillOpt exclusivamente offline. Las skills candidatas requieren PR
   + aprobación de admin antes de activarse.
5. **ADR-0021**: Toda skill debe declarar tools, permisos y modelo. No se permiten
   ejecuciones libre sin skill asignada.
6. **ADR-0022**: Implementar vLLM como fallback para datos clasificados como sensibles.
   El modelo local es opcional y configurable por organización.
