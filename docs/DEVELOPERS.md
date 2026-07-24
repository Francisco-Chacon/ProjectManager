# InverAI Platform — Documentación para Desarrolladores

## Stack tecnológico

| Capa | Tecnología | Versión |
|---|---|---|
| **Monorepo** | pnpm + Turborepo | pnpm 9, turbo 2 |
| **Backend** | NestJS + TypeScript | 10.x |
| **Frontend** | Next.js (App Router) + React 19 | 15.1 |
| **UI** | Tailwind CSS + shadcn/ui (Radix) | 3.4 |
| **Base de datos** | PostgreSQL + pgvector | 16 |
| **ORM** | Prisma | 6.x |
| **Caché/Colas** | Redis + BullMQ | 7 |
| **Almacenamiento** | MinIO (S3-compatible) | latest |
| **IA** | OpenRouter (gateway multi-modelo) | API v1 |
| **CI/CD** | GitHub Actions | — |

---

## Estructura del proyecto

```
InverAI/
├── apps/
│   ├── web/                          # Frontend Next.js
│   │   ├── src/
│   │   │   ├── app/                  # App Router pages
│   │   │   │   ├── (auth)/           # Login
│   │   │   │   ├── (dashboard)/      # Chat, Requirements, Tasks, etc.
│   │   │   │   └── (dashboard)/admin/# Admin pages
│   │   │   ├── components/
│   │   │   │   ├── ui/               # shadcn/ui primitives
│   │   │   │   ├── chat/             # Chat components
│   │   │   │   ├── layout/           # Sidebar, Topbar, ThemeToggle
│   │   │   │   ├── requirements/     # Requirement editor
│   │   │   │   ├── tasks/            # Task components
│   │   │   │   ├── settings/         # API Keys, SMTP tabs
│   │   │   │   └── shared/           # DataTable, ConfirmDialog, etc.
│   │   │   ├── hooks/                # TanStack Query hooks
│   │   │   │   └── admin/            # Admin-specific hooks
│   │   │   └── lib/                  # API client, utils
│   │   └── e2e/                      # Playwright tests
│   │
│   └── api-orchestrator/             # Backend NestJS
│       ├── src/
│       │   ├── common/               # Guards, interceptors, decorators, DB
│       │   ├── health/               # Health check
│       │   └── modules/
│       │       ├── auth/             # Login, JWT, permissions
│       │       ├── conversations/    # Chat, ChatAI
│       │       ├── messages/         # Messages CRUD
│       │       ├── requirements/     # Requirements CRUD + approve
│       │       ├── tasks/            # Tasks + AgentRuns
│       │       ├── admin/            # Users, Orgs, Projects, Roles, Proxy
│       │       ├── providers/        # Providers, Models, Keys
│       │       ├── budgets/          # Budgets CRUD
│       │       ├── skills/           # Skills state machine
│       │       ├── audit/            # Audit events
│       │       ├── memory/           # Memory CRUD
│       │       ├── rag/              # RAG pipeline
│       │       ├── ai/               # AI orchestrator + prompts
│       │       ├── settings/         # System settings + SMTP
│       │       ├── sse/              # Server-Sent Events
│       │       └── resilience/       # Circuit breakers
│       └── test/                     # Unit tests
│
├── packages/
│   ├── contracts/                    # TypeScript interfaces (ports)
│   ├── domain/                       # Entities, value objects, enums
│   ├── authorization/                # RBAC + ABAC
│   ├── provider-adapters/            # OpenRouter, OpenAI, local
│   ├── agent-runtime-adapters/       # OpenCode, Hermes, Pi
│   ├── storage-adapters/             # MinIO, Supabase Storage
│   ├── github-adapter/               # Octokit (GitHub App)
│   ├── observability/                # Pino, Prometheus, Otel
│   └── testing/                      # Test factories, mocks
│
├── services/
│   ├── sandbox-manager/              # Docker sandbox
│   ├── hermes-agent/                 # Hermes runtime
│   ├── pi-worker/                    # Pi runtime
│   └── codebase-memory-mcp/         # MCP index
│
├── jobs/
│   ├── graphify-job/                 # Knowledge graph batch
│   └── skillopt-job/                 # Skill optimization batch
│
├── infra/
│   ├── docker/                       # Docker Compose (5 redes)
│   ├── database/                     # Prisma schema, migrations, seed
│   ├── github/                       # CI/CD workflows
│   └── monitoring/                   # Prometheus, alerting
│
└── docs/
    ├── requirements/                 # Catalog, traceability matrix
    ├── decisions/                    # ADRs, pending decisions
    ├── security/                     # Threat model, permissions
    ├── testing/                      # Acceptance plan
    ├── backlog/                      # Epics and stories
    ├── operations/runbooks/          # 13 runbooks
    ├── compliance/                   # Final audit report
    ├── QUICKSTART.md                 # This guide
    └── DEVELOPERS.md                 # Developer guide
```

---

## Arquitectura de alto nivel

```
┌──────────────┐     ┌─────────────────┐     ┌──────────────────┐
│   Navegador  │────▶│  Next.js (:3000) │────▶│  NestJS (:4000)  │
│   (React)    │◀────│  (App Router)    │◀────│  (REST API)      │
└──────────────┘     └─────────────────┘     └────────┬─────────┘
                                                      │
                          ┌───────────────────────────┼───────────┐
                          │            │              │           │
                    ┌─────▼────┐ ┌─────▼────┐ ┌──────▼─────┐ ┌──▼──┐
                    │PostgreSQL│ │  Redis   │ │   MinIO    │ │Open │
                    │+pgvector │ │  (cache) │ │ (storage)  │ │Router│
                    └──────────┘ └──────────┘ └────────────┘ └─────┘
```

**Patrón arquitectónico:** Hexagonal (Puertos/Adaptadores)
- Lógica de negocio NUNCA depende directamente de proveedores externos
- Todo servicio externo se usa mediante interfaces (ports)
- Adaptadores intercambiables (OpenRouter ↔ OpenAI ↔ local)

---

## Cómo agregar un nuevo módulo

### Backend (NestJS)

1. Crear el módulo en `apps/api-orchestrator/src/modules/mi-modulo/`
2. Crear `mi-modulo.service.ts` con la lógica de negocio
3. Crear `mi-modulo.controller.ts` con los endpoints REST
4. Crear `mi-modulo.module.ts` registrando servicio y controlador
5. Importar el módulo en `app.module.ts`
6. Si necesita datos, agregar modelo a `infra/database/prisma/schema.prisma`
7. Ejecutar `cd infra/database && npx prisma db push`

### Frontend (Next.js)

1. Crear página en `apps/web/src/app/(dashboard)/mi-pagina/page.tsx`
2. Crear hook en `apps/web/src/hooks/use-mi-recurso.ts` (usar TanStack Query)
3. Si es admin, agregar a `sidebar.tsx` en `adminNavItems`
4. Agregar ruta si necesita protección en `middleware.ts`

### Esquema de un hook

```typescript
"use client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";

export function useMiRecurso() {
  return useQuery({
    queryKey: ["mi-recurso"],
    queryFn: () => apiClient("/mi-endpoint"),
  });
}

export function useCrearMiRecurso() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data) => apiClient("/mi-endpoint", { method: "POST", body: data }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["mi-recurso"] }),
  });
}
```

---

## Roles y permisos

| Rol | Acceso |
|---|---|
| **Root** | Todo + Ajustes + Roles |
| **Administrador** | Todo admin, sin Ajustes |
| **Revisor** | PRs, tareas, auditoría |
| **Desarrollador** | Código, tareas, repos |
| **Analista** | Requerimientos, aprobación |
| **Cliente** | Solo chat (sin IA) |

Los permisos se gestionan en **Admin → Roles**. Cada permiso es `modulo:accion` (ej: `admin_providers:crear`).

---

## Variables de entorno

| Variable | Descripción | Default (dev) |
|---|---|---|
| `DATABASE_URL` | Conexión PostgreSQL | `postgresql://inverai:inverai_dev@localhost:5432/inverai` |
| `REDIS_URL` | Conexión Redis | `redis://localhost:6379` |
| `OPENROUTER_API_KEY` | API key de OpenRouter | — (configurar en UI) |
| `JWT_SECRET` | Secreto para JWT | `dev-secret-...` |

Las API keys de proveedores IA se configuran desde la UI en **Ajustes → API Keys**, no en `.env`.

---

## Comandos útiles

```bash
# Monorepo
pnpm install          # Instalar dependencias
pnpm build            # Compilar todo
pnpm typecheck        # Verificar tipos
pnpm test             # Ejecutar tests
pnpm dev              # Iniciar en modo desarrollo

# API
cd apps/api-orchestrator
pnpm build            # Compilar API
pnpm start            # Iniciar (producción)
# La API usa node dist/main.js con DATABASE_URL

# Frontend
cd apps/web
pnpm dev              # Iniciar en :3000
pnpm build            # Compilar producción

# Base de datos
cd infra/database
npx prisma db push    # Sincronizar schema
npx prisma studio     # UI de base de datos
npx prisma generate   # Generar cliente

# Docker
docker ps             # Ver servicios
docker start/stop inverai-postgres
```
