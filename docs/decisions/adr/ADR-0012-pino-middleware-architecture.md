# ADR-0012: Pino Logger & Middleware Architecture

## Context

The platform needs structured JSON logging with secret redaction, correlation ID propagation, and per-request logging. NestJS uses a default `console.log` LoggerService.

## Decision

1. **Logger**: Create `PinoLoggerService` implementing NestJS `LoggerService` — wraps `@inverai/observability` Pino instance with auto-redaction
2. **Middleware stack** (applied globally in AppModule):
   - `CorrelationIdMiddleware` (first) — generates or inherits `x-correlation-id` header
   - `RequestLoggerMiddleware` (second) — logs method, url, status, duration, correlationId on response finish

**Key design choices:**
- Pino replaces NestJS default logger via `app.useLogger()` (no `pino-http` dependency)
- Correlation ID flows into logs via Pino's `req` serializer
- Request logger categorizes by status: 500+ = warn, 400+ = warn, else info
- `initTracer()` called before `NestFactory.create()` to capture NestJS boot traces

## Consequences

**Positive:**
- Complete secret redaction (13 regex patterns, 26 sensitive keys)
- Structured JSON output in production, pretty-print in dev
- Correlation ID across all requests and logs
- No additional npm dependency (uses existing Pino from `@inverai/observability`)

**Risks:**
- Pino type strictness required `as string` casts in LoggerService adapter
- Middleware uses module-level Pino instance (singleton)
