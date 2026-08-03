# Arquitectura — InverAI

## Estilo

**Monolito modular** con servicios aislados para cargas compute-heavy.

```
┌─────────────────────────────────────────────────────────┐
│                     Frontend (Next.js)                   │
│                  App Router + Tailwind + shadcn          │
└────────────────────────┬────────────────────────────────┘
                         │ HTTP/REST + SSE
┌────────────────────────▼────────────────────────────────┐
│              API Orchestrator (NestJS)                    │
│  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐         │
│  │Auth  │ │Conv  │ │Req   │ │Task  │ │Memory│         │
│  └──────┘ └──────┘ └──────┘ └──────┘ └──────┘         │
│  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐                  │
│  │RAG   │ │AI    │ │Audit │ │Admin │                  │
│  └──────┘ └──────┘ └──────┘ └──────┘                  │
└────────────────────────┬────────────────────────────────┘
                         │
         ┌───────────────┼───────────────┐
         ▼               ▼               ▼
┌──────────────┐ ┌──────────────┐ ┌──────────────┐
│ Hermes Agent │ │  Pi Worker   │ │ Sandbox Mgr  │
└──────────────┘ └──────────────┘ └──────────────┘
         ▼
┌──────────────┐
│ Codebase MCP │
└──────────────┘
```

## Estructura del Monorepo

```
apps/
  web/                # Next.js + Tailwind + shadcn/ui
  api-orchestrator/   # NestJS monolito modular

packages/
  contracts/          # Tipos/DTOs compartidos
  domain/             # Lógica de negocio pura
  authorization/      # RBAC/ABAC
  provider-adapters/  # Interfaces para proveedores IA
  agent-runtime-adapters/
  github-adapter/
  forgejo-adapter/    # Post-MVP
  storage-adapters/
  secret-manager-adapters/
  observability/
  testing/
  eslint-config/

services/
  memory-service/
  sandbox-manager/
  codebase-memory-mcp/
  hermes-agent/
  opencode-runtime/
  pi-worker/

jobs/
  graphify-job/
  skillopt-job/

infra/
  docker/             # Dockerfiles + docker-compose
  database/           # Prisma schema + migraciones SQL
  monitoring/         # Prometheus + Grafana + Alertmanager
  github/             # GitHub App + webhooks
  security/           # Políticas de licencia y seguridad
```

## Principios

- **Ports & Adapters**: todos los servicios externos (Supabase, GitHub, OpenRouter, etc.) detrás de interfaces
- **Aislamiento por org/proyecto/repo**: cada consulta fuerza RLS o equivalente
- **Async por defecto**: operaciones pesadas vía BullMQ, nunca bloqueando HTTP
- **Audit trail inmutable**: todas las acciones con correlation_id, task_id, run_id

## Decisiones clave

| Decisión | Elección | Razón |
|----------|---------|-------|
| Backend | NestJS | Modular, DI, guards, OpenAPI nativo |
| ORM | Prisma + SQL crudo | Prisma para CRUD, SQL para pgvector/RAG |
| Colas | BullMQ + Redis | Durable, observable, reintentos |
| Agente | OpenCode (primario) | Pluggable vía AgentRuntimePort |
| Memoria | Servicio tipo Engram propio | Sin dependencia externa, control total |

## Redes Docker (5 aisladas)

| Red | Servicios | Acceso |
|-----|-----------|--------|
| `exposicion` | reverse-proxy, web | :80, :443 públicos |
| `aplicacion` | api-orchestrator, hermes-agent | Interno, autenticado |
| `ejecucion` | pi-worker, sandboxes, graphify | Sin entrada pública, salida restringida |
| `conocimiento` | codebase-memory-mcp, RAG | Aislada, consultas filtradas |
| `datos` | postgres, redis, minio | Privada, cifrado, backups |

## Aislamiento

- **Organizaciones**: RLS en PostgreSQL, `organization_id` en toda entidad
- **Proyectos**: anidado bajo organización
- **Repositorios**: anidado bajo proyecto
- **Roles**: Cliente, Analista, Desarrollador, Revisor, Administrador, Root, Agente IA

## Flujo de Datos

```
Frontend (Next.js) → API (NestJS) → AuthGuard → RolesGuard → PermissionGuard
  → Service Layer → Prisma/PostgreSQL | Redis/BullMQ | OpenRouter/IA
```

## Capas de Seguridad

1. **AuthGuard**: valida JWT + tokenVersion
2. **RolesGuard**: verifica rol mínimo requerido
3. **PermissionGuard**: verifica permiso específico (módulo:acción)
4. **RLS**: aislamiento a nivel base de datos

## Tecnologías Base

- **Runtime**: Node.js + TypeScript strict
- **API**: NestJS REST + OpenAPI/Swagger
- **Frontend**: Next.js App Router + TanStack Query
- **DB**: PostgreSQL + pgvector
- **Cache/Colas**: Redis + BullMQ
- **Orquestación**: Turborepo + pnpm
