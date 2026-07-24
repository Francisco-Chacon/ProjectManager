# ADR-0013: Prometheus Metrics Design

## Context

The platform must expose operational metrics for monitoring. Specification requires 19 metric categories covering providers, RAG, costs, security, sandbox, and HTTP performance.

## Decision

1. 22 Prometheus metrics defined in `packages/observability/src/metrics.ts` using `prom-client`
2. `MetricsController` exposes `GET /metrics` endpoint with Prometheus content-type (public, no auth)
3. Metrics include: provider latency/errors, RAG precision/recall, token usage, costs, security incidents, permission violations, sandbox consumption, HTTP request duration
4. Helper functions: `recordProviderCall()`, `recordTaskOutcome()`, `recordSecurityIncident()`, `recordPermissionIncident()`, `recordFallback()`, `recordRagQuality()`, `recordSandboxConsumption()`

**Key design choices:**
- Global registry (`metricsRegistry`) for all metrics
- Default app label: `inverai-platform`
- Organization label on all metrics for multi-tenant filtering
- HTTP duration histogram includes method, route, status_code for granular analysis

## Consequences

**Positive:**
- Prometheus can scrape `/metrics` (previously missing)
- 22 metrics cover all required categories
- Helper functions encapsulate labeling and observation logic

**Risks:**
- Metrics module imported but metrics are only populated when helper functions are called — no auto-population
- No alerting on metric cardinality (route label can explode if paths have dynamic segments)
