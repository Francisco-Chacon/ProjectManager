# ADR-0014: Trazas distribuidas con OpenTelemetry

**Estado:** Aceptado
**Fecha:** 2026-07-21
**Decisores:** Arquitecto Principal, Tech Lead

## Contexto

La plataforma requiere trazas distribuidas para ejecución asíncrona de tareas a través de API → workers → sandbox → GitHub. La especificación exige `correlation_id`, `task_id` y `run_id` en cada ejecución.

## Problema

¿Cómo implementar tracing distribuido que capture el flujo completo de una tarea (desde el frontend hasta el sandbox), sin requerir cambios de código en cada módulo, y que funcione en desarrollo local?

## Alternativas consideradas

| Alternativa | Ventajas | Desventajas | Decisión |
|------------|----------|-------------|----------|
| OpenTelemetry NodeSDK con auto-instrumentación | Cero cambios de código para coverage básico, estándar abierto | Custom attributes requieren código adicional | Seleccionada |
| Jaeger client nativo | Integración directa con Jaeger, sin OTLP | Vendor lock-in, menos ecosistema que OTel | Rechazada |
| Solo correlation_id en logs | Simple, sin dependencias externas | Sin trazas distribuidas, sin visualización de flujo | Rechazada |

## Decisión

1. OpenTelemetry NodeSDK con auto-instrumentaciones: `http`, `express`, `nestjs-core`
2. `initTracer(serviceName)` llamado en bootstrap antes de `NestFactory.create()`
3. OTLP HTTP exporter a `http://localhost:4318/v1/traces` (configurable vía `OTEL_EXPORTER_OTLP_ENDPOINT`)
4. Resource labels: `service.name` + `service.version` desde `npm_package_version`

**Pendiente post-MVP:**
- Agregar OTLP Collector (Tempo o Jaeger) a docker-compose.yml para desarrollo local
- Crear `TracingInterceptor` en NestJS que agregue `task_id`, `run_id`, `correlation_id` a cada span automáticamente desde el request context
- Deshabilitar `fs` instrumentation (ruido excesivo)

## Consecuencias

**Positivas:**
- Cobertura básica de trazas con cero cambios de código
- Service name y version auto-taggeados en todos los spans
- Compatible con cualquier backend OTLP (Jaeger, Grafana Tempo, SigNoz)

**Negativas:**
- Sin OTLP Collector en Docker Compose: trazas enviadas pero no recibidas en desarrollo local
- Sin custom span attributes para lógica de negocio (task_id, run_id): solo spans HTTP auto-instrumentados
- `initTracer()` falla silenciosamente si el endpoint OTLP no es alcanzable (sin health check)

## Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| Trazas no funcionales en desarrollo local (sin collector) | Alta | Medio | Agregar Tempo/Jaeger a docker-compose |
| Sin task_id/run_id en spans → imposible correlacionar tareas | Alta | Alto | Implementar TracingInterceptor post-MVP |
| Silenciosamente sin trazas si OTLP endpoint cae | Media | Medio | Agregar health check + log de warning si conexión falla |

## Seguridad

- Trazas no contienen datos de usuario ni secrets (solo metadata HTTP: método, ruta, status)
- Headers sensibles (Authorization, Cookie) no se incluyen en atributos de span
- Endpoint OTLP interno, no expuesto públicamente

## Costo

Sin costo adicional. OpenTelemetry JS es open source (Apache 2.0). Tempo/Jaeger son open source y pueden agregarse a docker-compose sin costo.

## Migración

Si se cambia de OTLP a otro protocolo (Zipkin): cambiar el exporter en `initTracer`. La instrumentación automática permanece; solo cambia el destino.

## Rollback

Deshabilitar `initTracer()` en bootstrap. Sin tracing, la plataforma sigue funcionando (solo se pierde visibilidad).
