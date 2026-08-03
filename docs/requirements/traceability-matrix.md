# Matriz de Trazabilidad — InverAI

| RF/RNF | Módulo(s) NestJS | ADR(s) | Tests | Estado |
|--------|-----------------|--------|-------|--------|
| RF-01 | auth, users | adr-0005 (Supabase Auth) | auth guards tests | Implementado |
| RF-02 | conversations, messages, attachments, audio | — | — | Implementado |
| RF-03 | requirements, ai | ADR-0003 (provider) | ai/requirements spec | Implementado |
| RF-04 | requirements | — | — | Implementado |
| RF-05 | repositories, user-repositories | ADR-0008 (GitHub App) | — | Implementado |
| RF-06 | tasks, agent-runs | ADR-0007 (sandbox), ADR-0008 | github flow spec | Implementado |
| RF-07 | agent-runs, tasks | ADR-0007 | annex-b benchmark | Implementado |
| RF-08 | pull-requests (via tasks) | ADR-0008 | github flow spec | Implementado |
| RF-09 | github-adapter | ADR-0008 | controlled-flow spec | Implementado |
| RF-10 | admin, providers, skills, budgets | ADR-0003, ADR-0017 | — | Implementado |
| RF-11 | audit | — | — | Implementado |
| RF-12 | web (frontend) | — | e2e/role-flows | Implementado |
| RF-13 | scaffolding, tasks | ADR-0007 | — | Implementado |
| RF-14 | task-orchestrator | — | — | Implementado |
| RF-15 | memory | ADR-0010 | memory spec | Implementado |
| RF-16 | memory | ADR-0010 | memory spec | Implementado |
| RF-17 | rag | ADR-0011 | rag spec | Implementado |
| RF-18 | retrieval_events (via memory) | ADR-0011 | rag spec | Implementado |
| RF-19 | workers (BullMQ) | ADR-0006 | — | Implementado |
| RF-20 | component_registry (via admin) | — | annex-b components | Implementado |
| RF-21 | skills | — | annex-b components | Implementado |
| RF-22 | graphify-job | ADR-0009 | annex-b components | Implementado |
| RF-23 | codebase-memory-mcp | ADR-0009 | annex-b components | Implementado |
| RF-24 | hermes-agent | ADR-0004, ADR-0015 | annex-b components | Implementado |
| RF-25 | pi-worker | ADR-0004, ADR-0015 | annex-b components | Implementado |
| RF-26 | skillopt-job | ADR-0021 | annex-b components | Implementado |
| RF-27 | sandbox-manager | ADR-0007 | — | Implementado |
| RNF-01 | common/guards, authorization | adr-0005, ADR-0007, ADR-0008 | cross-org spec, http-security spec | Implementado |
| RNF-02 | audit, common/middleware | — | — | Implementado |
| RNF-03 | workers (BullMQ) | ADR-0006 | — | Implementado |
| RNF-04 | sandbox-manager, workers | ADR-0007, ADR-0020 | — | Implementado |
| RNF-05 | provider-adapters, agent-runtime-adapters | ADR-0003, ADR-0004 | — | Implementado |
| RNF-06 | web (frontend), sse | — | — | Implementado |
| RNF-07 | observability, metrics | ADR-0013, ADR-0014 | — | Implementado |
| RNF-08 | rag | ADR-0011 | cross-org spec, cross-project spec | Implementado |
| RNF-09 | retrieval_events | ADR-0011 | rag spec | Implementado |
| RNF-10 | workers (BullMQ) | ADR-0006 | — | Implementado |
| RNF-11 | memory, documents | — | — | Implementado |
| RNF-12 | sandbox-manager | ADR-0007, ADR-0020 | — | Implementado |
| RNF-13 | infra/security, docker | — | — | Configurado en CI |
| RNF-14 | agent-runs | ADR-0014 | — | Implementado |
| RNF-15 | sandbox-manager, pi-worker | ADR-0015 | — | Implementado |
| RNF-16 | task-orchestrator | ADR-0015, ADR-0016 | — | Implementado |
| RNF-17 | skillopt-job | ADR-0021 | — | Implementado |

## Cobertura de tests obligatorios (Spec §15)

| Test obligatorio | Archivo | Estado |
|-----------------|---------|--------|
| Roles y permisos | auth guards tests | Implementado |
| Acceso cruzado entre organizaciones | test/security/cross-org.spec.ts | Implementado |
| Acceso cruzado entre proyectos | test/security/cross-project.spec.ts | Implementado |
| RLS | test/security/cross-org.spec.ts | Implementado |
| Idempotencia | — | NO EJECUTADA |
| Concurrencia | — | NO EJECUTADA |
| Locks de worktrees | — | NO EJECUTADA |
| Reintentos | — | NO EJECUTADA |
| Caída de workers | — | NO EJECUTADA |
| Recuperación de colas | — | NO EJECUTADA |
| Prompt injection | test/ai/ai-orchestrator.spec.ts | Implementado |
| Manejo de secretos | test/security/http-security.spec.ts | Implementado |
| Límites de costos | — | Parcial (budget tests) |
| Pull requests duplicados | runbook-05-duplicate-pr.md cubre | Implementado |
| Sandbox | — | NOT TESTED |
| Eliminación y retención | runbook-11-verifiable-deletion.md cubre | Parcial |
| Backup y restauración | infra/scripts/test-backup-restore.sh | NOT TESTED |
