# Arquitectura — InverAI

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
  storage-adapters/
  observability/
  testing/

services/
  memory-service/     # Memoria persistente tipo Engram
  sandbox-manager/    # Contenedores Docker efímeros
  agent-worker/       # Ejecución de agentes
  codebase-memory-mcp/ # Indexación de codebase

infra/
  docker/             # Dockerfiles multi-stage
  database/           # Prisma schema + migraciones SQL
  monitoring/         # Grafana dashboards
  github/             # GitHub App config
```

## Aislamiento

- **Organizaciones**: RLS en PostgreSQL, `organization_id` en toda entidad
- **Proyectos**: anidado bajo organización
- **Repositorios**: anidado bajo proyecto
- **Roles**: Cliente, Analista, Desarrollador, Revisor, Administrador, Root

## Flujo de Datos

```
Frontend (Next.js) → API (NestJS) → AuthGuard → RolesGuard → PermissionGuard
  → Service Layer → Prisma/PostgreSQL | Redis/BullMQ | OpenRouter/IA
```

## Capas de Seguridad

1. **AuthGuard**: valida JWT + `tokenVersion`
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
