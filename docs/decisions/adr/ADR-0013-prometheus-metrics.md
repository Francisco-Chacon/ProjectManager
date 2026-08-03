# ADR-0013: Diseño de métricas Prometheus

**Estado:** Aceptado
**Fecha:** 2026-07-21
**Decisores:** Arquitecto Principal, Tech Lead

## Contexto

La plataforma debe exponer métricas operativas para monitoreo. La especificación requiere 19 categorías de métricas cubriendo proveedores, RAG, costos, seguridad, sandbox y rendimiento HTTP.

## Problema

¿Cómo diseñar la capa de métricas para que cubra todas las categorías requeridas, sea auto-poblada (no dependa de que el desarrollador llame helpers manualmente), y exponga un endpoint seguro para Prometheus?

## Alternativas consideradas

| Alternativa | Ventajas | Desventajas | Decisión |
|------------|----------|-------------|----------|
| prom-client con helpers manuales | Control total, sin overhead de auto-instrumentación | Riesgo de métricas en cero si el dev olvida llamar al helper | Seleccionada (MVP) |
| Auto-instrumentación vía interceptors/guards | Cero dependencia del desarrollador, consistencia garantizada | Mayor complejidad inicial, posible overhead en hot path | Pendiente (post-MVP) |
| OpenTelemetry Metrics SDK | Unificado con tracing, estándar abierto | SDK en desarrollo (no estable para métricas en Node.js) | Rechazada |

## Decisión

1. 22 métricas Prometheus definidas en `packages/observability/src/metrics.ts` usando `prom-client`
2. `MetricsController` expone `GET /metrics` con content-type Prometheus
3. Métricas incluyen: latencia/errores de proveedor, precisión/cobertura RAG, uso de tokens, costos, incidentes de seguridad, violaciones de permisos, consumo de sandbox, duración de requests HTTP
4. Helpers: `recordProviderCall()`, `recordTaskOutcome()`, `recordSecurityIncident()`, `recordPermissionIncident()`, `recordFallback()`, `recordRagQuality()`, `recordSandboxConsumption()`

**Pendiente post-MVP:**
- Auto-population vía NestJS interceptors para eliminar dependencia de llamadas manuales
- Métrica `sandbox_provisioning_duration_seconds` (histograma)
- Protección del endpoint `/metrics` con autenticación (AuthGuard) o IP allowlist

## Consecuencias

**Positivas:**
- Prometheus puede scrapear `/metrics` correctamente
- 22 métricas cubren todas las categorías requeridas
- Helpers encapsulan lógica de etiquetado y observación

**Negativas:**
- Sin auto-population: si un dev olvida llamar `recordTaskOutcome()`, la métrica reporta 0
- `/metrics` es público sin auth en MVP (riesgo de exposición de métricas operativas)
- Sin protección contra cardinalidad explosiva (route label con segmentos dinámicos)

## Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| Métricas en cero por falta de llamadas a helpers | Alta | Medio | Post-MVP: migrar a auto-population vía interceptors |
| Exposición de métricas a atacantes | Media | Bajo | Post-MVP: proteger /metrics con auth o IP allowlist |
| Cardinalidad explosiva en label `route` | Baja | Alto | Normalizar rutas con parámetros (`/tasks/:id` → `/tasks/:id`) |

## Seguridad

- `/metrics` endpoint actualmente público — agregar `@UseGuards(AuthGuard)` o middleware de IP allowlist en staging
- Métricas no exponen datos de usuario (solo agregados con labels de organización)
- Sin PII en nombres de métricas o labels

## Costo

Sin costo adicional. prom-client es open source (Apache 2.0). Prometheus está en docker-compose.

## Migración

Si se migra a OpenTelemetry Metrics: implementar adaptador que traduzca los helpers actuales a OTel instruments. Las métricas de negocio permanecen igual; cambia el backend de recolección.

## Rollback

Revertir a no exponer `/metrics`. Las métricas se pierden pero la plataforma sigue funcionando.
