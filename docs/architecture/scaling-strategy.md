# InverAI — Scaling Strategy (MVP / Post-MVP)

## MVP: Vertical Scaling

For the MVP phase, all services run as a single instance via Docker Compose
on one server. Scaling is achieved by:

| Resource | Strategy |
|----------|----------|
| CPU      | Increase `deploy.resources.limits.cpus` in `docker-compose.prod.yml` |
| Memory   | Increase `deploy.resources.limits.memory` in `docker-compose.prod.yml` |
| Storage  | Increase disk + extend `postgres_data`, `minio_data` volumes |
| Backups  | Host cron running `infra/scripts/backup.sh` every 6h |

Single-server limits:
- Max ~8 vCPU, 32 GB RAM (typical cloud VM)
- PostgreSQL handles thousands of concurrent connections
- Redis handles queue up to ~10k pending jobs
- MinIO handles TB-scale with single-node deployment

## Post-MVP: Horizontal Scaling

When the single-server approach reaches limits, decompose as follows:

### 1. Database → Managed Service
- Replace in-Docker PostgreSQL with Supabase managed or RDS
- Enables automated scaling, backups, read replicas

### 2. Queue Workers → Auto-scaled
- Move `pi-worker`, `graphify-job`, `skillopt-job` to separate instances
- Scale based on `inverai_queue_depth` metric
- Target: max 100 pending jobs per queue before scaling

### 3. API → Horizontal Instances
- Stateless API allows multiple instances behind Traefik
- Session affinity not needed (JWT-based auth)
- Scale based on `http_request_duration_seconds` p95 > 500ms

### 4. Sandboxes → Dedicated Fleet
- `sandbox-manager` + `opencode-runtime` on dedicated execution hosts
- Each host runs isolated Docker daemon (no socket sharing)
- Scale based on `inverai_active_worktrees` gauge

### 5. MCP & Memory → Separate Services
- `codebase-memory-mcp` on dedicated host with local SSD for indices
- RAG vector queries benefit from low-latency local storage

## Kubernetes Path (Future)

1. Decompose monolith NestJS into domain services (tasks, auth, webhooks)
2. Create Helm charts for each service
3. HPA based on custom metrics (from Prometheus)
4. Cluster with node pools: general, execution (with Docker), memory (local SSD)

## Anti-patterns to avoid

- Do NOT scale `postgres-exporter` or `node-exporter` (sidecar model)
- Do NOT run multiple `sandbox-manager` without distributed lock coordination
- Do NOT split the monolith before reaching clear scaling limits
- Do NOT use Kubernetes for <5 services (overhead > benefit)
