# Acceptance Evidence — Blocks 3–7 Implementation

## Scope

Verification of implementation for Bloques 3 (Docker/Infra) through 7 (Observability).

## Evidence

### Block 3 — Docker & Infrastructure

| Criterion | Evidence |
|---|---|
| Docker Compose with 14 services | `infra/docker/docker-compose.yml` — web, api, hermes, pi, sandbox, mcp, graphify, skillopt, postgres, redis, minio, prometheus, grafana, alertmanager |
| Dockerfile.dev for api | `apps/api-orchestrator/Dockerfile.dev` |
| Dockerfile.dev for hermes | `services/hermes-agent/Dockerfile.dev` |
| Dockerfile.dev for pi-worker | `services/pi-worker/Dockerfile.dev` |
| Dockerfile.dev for sandbox | `services/sandbox-manager/Dockerfile.dev` |
| Dockerfile.dev for mcp | `services/codebase-memory-mcp/Dockerfile.dev` |
| DB init scripts | `infra/database/init/01-extensions.sql`, `02-embeddings.sql` |
| Five isolated networks | Defined in `docker-compose.yml` — exposicion, aplicacion, ejecucion, conocimiento, datos |

### Block 4 — Vertical Flow

| Criterion | Evidence |
|---|---|
| Conversations module | `conversation.service.ts` + `conversation.controller.ts` |
| Messages module | `message.service.ts` + `message.controller.ts` |
| Requirements module | `requirement.service.ts` + `requirement.controller.ts` |
| Tasks module | `task.service.ts` + `task.controller.ts` |
| Agent runs module | `agent-run.service.ts` + `agent-run.controller.ts` |
| Task orchestrator | `task-orchestrator.module.ts` with services |
| SSE module | `sse/` directory with controller + service |
| Audit module | `audit.service.ts` + `audit.controller.ts` |
| All modules in AppModule | `app.module.ts` imports all 20+ modules |

### Block 5 — Tests

| Criterion | Evidence |
|---|---|
| Test suites | 12 suites |
| Test count | 362 tests |
| Test result | 362/362 passing |
| Typecheck | 18/18 packages clean |
| Build | `nest build` successful |

### Block 6 — Memory & RAG

| Criterion | Evidence |
|---|---|
| MemoryService methods | 11: capture, classify, normalize, consolidate, retrieve, semanticSearch, version, detectConflicts, approve, archive, expire, exportMemories, delete |
| Status state machine | Validates transitions: captured→classified→consolidated→approved→archived/expired |
| RAGService | ingestDocument, query (hybrid tsquery + fallback), getChunks, invalidateIndex, rebuildIndex |
| IngestionWorker | Chunking + cleanup + index in BullMQ |
| ConsolidationWorker | Expire, detect conflicts, merge duplicates in BullMQ |

### Block 7 — Observability

| Criterion | Evidence |
|---|---|
| OpenTelemetry init | `main.ts` calls `initTracer("api-orchestrator")` |
| Pino logger | `pino-logger.service.ts` adapts NestJS LoggerService → Pino |
| Correlation ID | `correlation-id.middleware.ts` generates/inherits `x-correlation-id` |
| Request logger | `request-logger.middleware.ts` logs method, url, status, duration, correlationId |
| Metrics endpoint | `metrics.controller.ts` exposes `GET /metrics` with Prometheus content-type |
| Grafana dashboards | `inverai-overview.json` with 12 panels |
| Grafana datasource | `prometheus.yml` provisioning points to `http://prometheus:9090` |
| Alertmanager | `alertmanager.yml` with critical/warning routes |
| Prometheus alert rules | 15 rules in `alerting-rules.yml` |

## Verification Command

```bash
pnpm typecheck && pnpm --filter api-orchestrator build && pnpm --filter api-orchestrator test
# Result: typecheck OK, build OK, 362/362 tests OK
```
