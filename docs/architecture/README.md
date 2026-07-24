# InverAI Platform — Architecture

## Overview

InverAI is an internal development platform powered by AI agents. It receives requests via text, audio, images, and documents; converts informal requests into formal, editable requirements; enables human review and approval; modifies existing projects or generates new ones; and executes each task in isolated sandboxes.

## Architecture Style

**Modular Monolith** with isolated process services for compute-heavy workloads.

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
│  │Module│ │Module│ │Module│ │Module│ │Module│         │
│  └──────┘ └──────┘ └──────┘ └──────┘ └──────┘         │
│  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐                  │
│  │RAG   │ │AI    │ │Audit │ │Admin │                  │
│  │Module│ │Module│ │Module│ │Module│                  │
│  └──────┘ └──────┘ └──────┘ └──────┘                  │
└────────────────────────┬────────────────────────────────┘
                         │
         ┌───────────────┼───────────────┐
         ▼               ▼               ▼
┌──────────────┐ ┌──────────────┐ ┌──────────────┐
│ Hermes Agent │ │  Pi Worker   │ │ Sandbox Mgr  │
│ (Code gen)   │ │ (Secondary)  │ │ (Docker)     │
└──────────────┘ └──────────────┘ └──────────────┘
         ▼
┌──────────────┐
│ Codebase MCP │
│ (Indexing)   │
└──────────────┘
```

## Core Principles

- **Ports & Adapters**: All external services (Supabase, GitHub, OpenRouter, etc.) behind interfaces
- **Isolation by org/project/repo**: Every query enforces RLS or equivalent
- **Async by default**: Heavy operations via BullMQ queues, never blocking HTTP
- **Immutable audit trail**: All actions logged with correlation_id, task_id, run_id

## Key Design Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Backend framework | NestJS | Modular, DI, guards, OpenAPI out of the box |
| ORM | Prisma + raw SQL | Prisma for CRUD, raw SQL for pgvector/RAG |
| Queue | BullMQ + Redis | Durable, observable, retry semantics |
| Agent runtime | OpenCode (primary) | Pluggable via AgentRuntimePort |
| Memory | Custom Engram-like service | No external dependency, full control |

## Network Architecture (Docker)

Five isolated bridge networks:

| Network | Exposed | Services |
|---------|---------|----------|
| exposicion | :80, :443 | reverse-proxy, web |
| aplicacion | Internal | api-orchestrator, hermes-agent |
| ejecucion | Internal | pi-worker, sandboxes, graphify |
| conocimiento | Internal | codebase-mcp, RAG |
| datos | Internal | postgres, redis, minio |

## Security Model

- JWT validated server-side (never trust frontend roles)
- RBAC + ABAC via guards (Auth → Roles → Permissions)
- Row Level Security at DB level
- Sandboxes: non-root, read-only FS, no capabilities, network disabled by default
- No Docker socket exposed inside agents
