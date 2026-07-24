# ADR-0014: OpenTelemetry Tracing

## Context

The platform requires distributed tracing for async task execution across API → workers → sandbox → GitHub. Specification mandates `correlation_id`, `task_id`, and `run_id` in every execution.

## Decision

1. OpenTelemetry NodeSDK with auto-instrumentations: `http`, `express`, `nestjs-core`
2. `initTracer(serviceName)` called at bootstrap before NestFactory.create()
3. OTLP HTTP exporter to `http://localhost:4318/v1/traces` (configurable via `OTEL_EXPORTER_OTLP_ENDPOINT`)
4. Resource labels: `service.name` + `service.version` from `npm_package_version`

**Key design choices:**
- Full auto-instrumentation covers HTTP requests, Express routing, NestJS guards/interceptors
- `fs` instrumentation disabled to reduce noise
- Graceful shutdown on SIGTERM
- SDK lock prevents double initialization

## Consequences

**Positive:**
- Zero code changes for basic trace coverage (auto-instrumentation)
- Service name and version auto-tagged on all spans
- Compatible with any OTLP backend (Jaeger, Grafana Tempo, SigNoz)

**Risks:**
- No OTLP collector running in Docker Compose — traces are sent but not received (needs collector or direct Jaeger)
- No custom span attributes for business logic (task_id, run_id) — only auto-instrumented HTTP spans
- `initTracer()` will fail silently if endpoint unreachable (no health check)
