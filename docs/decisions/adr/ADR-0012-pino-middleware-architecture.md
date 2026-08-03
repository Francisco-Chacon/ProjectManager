# ADR-0012: Arquitectura de logging con Pino

**Estado:** Aceptado
**Fecha:** 2026-07-21
**Decisores:** Arquitecto Principal, Tech Lead

## Contexto

La plataforma necesita logging JSON estructurado con redacción de secretos, propagación de correlation ID, y logging por request. NestJS usa por defecto `console.log` como LoggerService.

## Problema

¿Cómo implementar logging estructurado en NestJS que cumpla con: JSON estructurado (compatible con OpenTelemetry), redacción automática de secretos, propagación de correlation_id entre servicios, y mínimo overhead?

## Alternativas consideradas

| Alternativa | Ventajas | Desventajas | Decisión |
|------------|----------|-------------|----------|
| Pino con adaptador NestJS LoggerService | Alto rendimiento, JSON nativo, ecosistema maduro, redacción vía serializers | Requiere wrapper para NestJS | Seleccionada |
| Winston | Popular en ecosistema Node.js, muchos transports | Menor rendimiento que Pino, más verboso | Rechazada |
| Solo console.log + JSON.stringify | Sin dependencias | Sin redacción, sin niveles, sin structured logging real | Rechazada |

## Decisión

1. **Logger**: `PinoLoggerService` implementando NestJS `LoggerService`, envolviendo instancia Pino de `@inverai/observability` con redacción automática
2. **Middleware stack** (aplicado globalmente en AppModule):
   - `CorrelationIdMiddleware`: genera/extrae `x-correlation-id` y lo inyecta en AsyncLocalStorage
   - `RequestLoggerMiddleware`: registra método, URL, status code, duración por request
   - Redacción de headers sensibles: Authorization, Cookie, x-api-key

## Consecuencias

**Positivas:**
- JSON estructurado compatible con ELK, Grafana Loki, OpenTelemetry
- Redacción automática (no depende de que el dev recuerde no loguear secretos)
- correlation_id propagado automáticamente entre requests
- Alto rendimiento (Pino es el logger más rápido del ecosistema Node.js)

**Negativas:**
- Configuración de serializers requiere mantenimiento cuando se agregan nuevos campos sensibles
- AsyncLocalStorage tiene overhead mínimo pero no nulo

## Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| Nuevo campo sensible no redactado | Media | Alto | Revisión de serializers en PR review; test que verifica redacción de patrones conocidos |
| AsyncLocalStorage no funciona en workers | Baja | Medio | Workers heredan correlation_id del job data, no de ALS |

## Seguridad

- Redacción de: passwords, tokens, api keys, secrets, authorization headers
- Nunca loguear bodies completos (solo metadata: tamaño, tipo)
- Logs en producción sin stack traces (excepto en errores 5xx)

## Costo

Sin costo adicional. Pino es open source (MIT).

## Migración

Si se cambia de Pino a otro logger: implementar nuevo adaptador de NestJS LoggerService. La aplicación depende de la interfaz, no de Pino directamente.

## Rollback

Revertir a `ConsoleLogger` de NestJS. Se pierde structured logging y redacción automática.
