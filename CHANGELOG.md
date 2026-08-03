# Changelog

## [0.5.0] — 2026-07-23 — MVP Development Complete (pre-governance)

### Governance
- 6 ADRs de gobierno aprobados para MVP: ADR-0016 (datos externos), ADR-0017 (proveedores), ADR-0018 (costos), ADR-0019 (retención), ADR-0021 (SkillOpt), ADR-0022 (modelo local)
- ADR-0025: formalización del rol Root con controles (MFA, sesión 15 min, auditoría)
- Agente IA documentado en matriz de permisos
- Schema: modelos Membership (N:M User-Organization) y Environment agregados
- Migración 018: memberships, environments, environment_id en tasks y agent_runs
- Runbook-11 reescrito con tablas reales del schema + sección GDPR

### Added
- Global exception filter (`AllExceptionsFilter`) — stack trace oculto en producción, respuestas consistentes en errores
- Timeout interceptor — 120s por request, configurable via `REQUEST_TIMEOUT_MS`
- Compression middleware (gzip) en todas las respuestas
- Correlation ID en header de respuesta (`x-correlation-id`)
- Validación de entorno al startup (`validateEnv`) — falla temprano si faltan vars críticas
- Redacción de headers sensibles (Authorization, Cookie) en logs
- Rate limiting configurable desde env vars (`THROTTLER_*`)
- `forbidNonWhitelisted` en ValidationPipe
- Conexión a base de datos con retry exponencial (3 intentos)
- Pruebas para exception filter y response interceptor

### Infrastructure
- GitHub App manifest, permisos y guía de setup (`infra/github/`)
- Production Dockerfiles para hermes-agent, pi-worker, opencode-runtime
- `docker-compose.staging.yml` — entorno de staging con rate limits permisivos y sin HTTPS
- Script `scripts/prisma-migrate.sh` para init container
- Healthcheck en api-orchestrator (producción y staging)

### Security
- Adaptador Vault para secret-manager (`secret-manager-adapters/src/vault-secret-manager.ts`)
- Secrets redactados en todos los logs
- Timeout por request para evitar resource exhaustion

### Frontend
- Página de notificaciones (`/notifications`) con mark read, mark all read
- Página de actividad (`/activity`) con tareas activas e historial

### Notifications
- Modelo `Notification` en base de datos (migración 015)
- `GET /notifications`, `POST /:id/read`, `POST /read-all`
- Notificaciones al creador cuando una tarea completa o falla
- Notificaciones a revisores cuando hay tareas pendientes de aprobar

### API Keys por usuario
- `user_provider_keys` — cada usuario puede gestionar sus propias API keys
- `provider_blocks` — admin bloquea usuarios por proveedor (migración 016)
- `KeyResolverService` — resuelve qué key usar (org | user | auto)
- `providers.locked` — admin puede bloquear key org para que usuarios no la modifiquen

### User Budgets
- `Budget.userId` opcional — cuotas por usuario dentro de la org
- `GET/POST/PATCH /budgets/user/:userId`
- Approve endpoint verifica user budget antes de encolar tarea

### Branch selection
- `Task.sourceBranch` y `Task.targetBranch` (migración 017)
- El usuario elige de qué rama bifurcar y contra qué rama abrir el PR
- Fallback a `defaultBranch` del repositorio

## [0.4.1] — 2026-07-17

### Fixed
- Auth webhook sync con roles de Supabase
- TTL de locks en Redis ajustado a 30 minutos
- Timeout de sidecar en Pi worker

## [0.4.0] — 2026-07-10

### Added
- Cross-user worktree locks — `RedisLockService` almacena `userId` en metadata del lock
- `LockMetadata.userId` en `@inverai/contracts`
- `TaskOrchestratorService.executeTask()` verifica lock antes de ejecutar
- `UserRepositoryService.assertAccess()` — verifica permisos del usuario en el repo

### Security
- RLS policies migration (`012_rls_policies.sql`) para todas las tablas con tenant isolation
- Tests de seguridad: HTTP security, cross-org, cross-project
- `SECURITY.md`, `CONTRIBUTING.md`

## [0.3.0] — 2026-07-03

### Added
- Invitación de usuarios con temp password + expiry 24h
- `mustChangePassword` + `tokenVersion` en User
- `AuthService.changePassword()` con validación de política + rate limiting
- `AuthGuard` async con `verifyJwtWithTokenVersion`
- `PasswordValidator` configurable por org
- `RateLimitService` + `TenantThrottlerGuard` con límites por organización
- MailService con SMTP configurable desde `system_settings`

## [0.2.0] — 2026-06-20

### Added
- Memoria persistente (memory-service)
- RAG con búsqueda híbrida (pgvector)
- Sandbox manager con Dockerode
- GitHub adapter + Octokit
- Agent runtimes: OpenCode, Hermes, Pi
- Graphify job + SkillOpt job
- Codebase Memory MCP
- Observabilidad: OpenTelemetry, Pino, Prometheus, Grafana
- Docker Compose con 5 redes aisladas
- Monorepo con Turborepo + pnpm

## [0.1.0] — 2026-06-01

### Added
- Proyecto inicial con NestJS + Next.js
- Autenticación JWT + Supabase Auth
- RBAC + ABAC
- Prisma + PostgreSQL
- BullMQ + Redis
- OpenAPI/Swagger
- Rate limiting base
- Helmet + CORS
- Graceful shutdown
