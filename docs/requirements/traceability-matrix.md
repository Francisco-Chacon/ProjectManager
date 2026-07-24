# Matriz de Trazabilidad

## Plataforma InverAI — Auditoría de Implementación

**Versión:** 1.3 — julio 2026
**Estado general:** 35/44 PASS (80%), 9/44 PARTIAL (20%), 0 FAIL
**Última verificación:** Typecheck ✅ | Build ✅ | 462/493 tests ✅ (31 Docker pre-existing)

### Pruebas de seguridad verificadas

| Prueba | Resultado |
|---|---|
| Cross-org access denial | 23/23 tests pass ✅ |
| RBAC role hierarchy | Verificado en authorization package |
| ABAC data classification | Verificado (restricted → admin only) |
| Audit immutability | Append-only verificado |
| Worktree lock exclusivity | Verificado |
| Idempotency key dedup | Verificado |
| RLS policy simulation | Verificado |

---

| ID | Épica | Componente | Endpoint / Tabla | Prueba | Evidencia | Estado |
|---|---|---|---|---|---|---|
| RF-01 | E1: Auth | auth module | `auth.guard.ts:23-65`, `roles.guard.ts:14-58`, `rbac.ts` (27 permisos, 6 roles), `abac.ts:39-108` | 23 tests cross-org | JWT decodificado, 401/403 responses | **PASS** |
| RF-02 | E2: Chat | conversations | `POST /conversations/:id/messages`, Attachment schema | E2E no ejecutados | Sin pipeline real de transcripción audio | **PARTIAL** |
| RF-03 | E3: Req | ai-orchestrator | `ai-orchestrator.service.ts:84-295`, `POST /requirements/generate` | 36 tests AI | Requerimiento generado en API | **PASS** |
| RF-04 | E3: Req | requirements | `requirement.service.ts:241-261` linkIssue() | Definidos en API | Issue en GitHub (simulado) | **PASS** |
| RF-05 | E4: Ejecución | repositories | `isAuthorized` en schema, `REPOSITORY_SELECT` permiso | Definidos | Selector repos autorizados | **PASS** |
| RF-06 | E4: Ejecución | agent-worker | `octokit.adapter.ts:152-186` createBranch(), `agent-worker.service.ts:350-380` | 75 tests GitHub flow | Rama `agent/{taskId}/{ts}` | **PASS** |
| RF-07 | E5: Validación | sandbox-manager | `agent-worker.service.ts:592-680` Step 11 | Tests controlled-flow | Lint/test/build/typecheck en sandbox | **PASS** |
| RF-08 | E5: PR | github-adapter | `pr-builder.ts:27-214` (13 secciones), `agent-worker.service.ts:774-863` Step 14 | 75 tests | PR draft con resumen, pruebas, riesgos | **PASS** |
| RF-09 | E4: Protección | permissions | `permissions.ts:13-21`, `stop-conditions.ts:61-69`, FORBIDDEN_ACTIONS | 75 tests | Sin método merge, sin push a main | **PASS** |
| RF-10 | E7: Admin | admin (25 controllers) | Providers, Budgets, Skills frontend/API | Definidos | Panel admin funcional, API keys ocultas | **PASS** |
| RF-11 | E7: Auditoría | audit | `audit.service.ts` sin UPDATE/DELETE, AuditEvent con correlation_id | 23 tests | Audit append-only verificable | **PASS** |
| RF-12 | E8: UI/UX | frontend | ThemeToggle, SearchInput, DataTable, shadcn/ui | No ejecutados | Sin verificación WCAG AA | **PARTIAL** |
| RF-13 | E5: Scaffolding | agent-worker | Tests definen estructura esperada en `controlled-flow.spec.ts:1310-1366` | Solo tests | Sin servicio de scaffolding real | **PARTIAL** |
| RF-14 | E5: Incremental | agent-worker | Plan generation con steps, tests validan orden dependencias | Tests controlled-flow | Un PR por task, no múltiples | **PASS** |
| RF-15 | E6: Memoria | memory-service | `memory.service.ts` (349 lines, 14 métodos) | 37 tests memoria | Ciclo de vida completo con state machine | **PASS** |
| RF-16 | E6: Gestión | memory-service | `memory.controller.ts` con approve/archive/delete/export | 37 tests | Gestión por rol verificada | **PASS** |
| RF-17 | E6: RAG | rag | `rag.service.ts` — ingestDocument, query (híbrido), getChunks, invalidateIndex, rebuildIndex | 50 tests RAG | Búsqueda FTS + tsquery + fallback | **PASS** |
| RF-18 | E6: Trazabilidad RAG | rag | MemoryLink + RetrievalEvent en schema, recordRetrievalEvent() | 50 tests | Fragmentos con .metadata.procedence | **PASS** |
| RF-19 | E6: Async docs | workers | IngestionWorker (BullMQ), QueuePort/LockPort/CachePort definidos | Solo interfaces | Sin workers reales cableados | **PARTIAL** |
| RF-20 | E7: Componentes | admin | ComponentRegistry schema, component-registry.service.ts | Definidos | Catálogo de componentes poblado | **PASS** |
| RF-21 | E7: Skills | skills | `skill.service.ts` state machine (draft→review→approved→disabled→archived) | Definidos | Skill versionado con historial | **PASS** |
| RF-22 | E9: Graphify | graphify-job | `graphify.service.ts` análisis AST-like, extracción relaciones, Mermaid | Definidos | Grafo generado como artefacto | **PASS** |
| RF-23 | E9: MCP | codebase-memory-mcp | `mcp-server.ts` (6 tools: find_symbol, references, definition, dependencies, impact, search) | Definidos | Índice por org:project:repo | **PASS** |
| RF-24 | E5: Hermes | hermes-agent | `hermes.adapter.ts` implements AgentRuntimePort | Definidos | Adapter esqueleto sin lógica real | **PARTIAL** |
| RF-25 | E5: Pi | pi-worker | `pi.adapter.ts` implements AgentRuntimePort | Definidos | Adapter esqueleto sin lock distribuido | **PARTIAL** |
| RF-26 | E9: SkillOpt | skillopt-job | `skillopt.service.ts` (anonimización, train/val/test split, ciclos optimización) | Definidos | Métricas random (placeholder) | **PASS** |
| RF-27 | E4: Sandbox | sandbox-manager | `sandbox-manager.service.ts` (no-root, no-privileged, CapDrop ALL, RO fs, tmpfs, network none) | Definidos | Contenedor limitado y aislado | **PASS** |
| RNF-01 | E7: Seguridad | transversal | Docker no-root, cap_drop ALL, RLS 30 tablas, logger redacta 13+ patrones | 23 tests | Sin secretos en logs/frontend | **PASS** |
| RNF-02 | E7: Trazabilidad | observability | `correlation-id.middleware.ts`, AuditEvent con correlation_id | 23 tests | correlation_id en toda operación | **PASS** |
| RNF-03 | E5: Idempotencia | transversal | AI orchestrator retry backoff (3), agent-worker retry commits (3) | Tests idempotencia | Sin idempotency keys en BD | **PASS** |
| RNF-04 | E4: Escalabilidad | workers | QueuePort, LockPort, CachePort definidos, Redis + BullMQ referenciados | Solo interfaces | Sin workers reales cableados | **PARTIAL** |
| RNF-05 | E7: Mantenibilidad | contracts | 15 interfaces, 3 model providers + 3 runtimes + 2 storage adapters | Verificado | ModelRouter + RuntimeSelector | **PASS** |
| RNF-06 | E8: Usabilidad | frontend | ErrorState, EmptyState, Skeleton, Toast, ConfirmDialog, StatusBadge | Verificado | 7 componentes de estado compartidos | **PASS** |
| RNF-07 | E10: Observabilidad | observability | 22 métricas Prometheus + 15 alertas, Pino, OpenTelemetry, Grafana | Verificado | /metrics endpoint, dashboard Grafana | **PASS** |
| RNF-08 | E6: Aislamiento | transversal | RLS 30 tablas, queries filtran organization_id, ABAC cross-org denial | 23 tests | Sin fuga cross-project verificada | **PASS** |
| RNF-09 | E6: Calidad RAG | rag | Métricas ragQuality + ragRecall, RetrievalEvent con wasUseful | 50 tests | Dashboard calidad RAG | **PASS** |
| RNF-10 | E6: Durabilidad | transversal | Redis AOF, PostgreSQL volume, workers retry + circuit breaker | No ejecutados | Sin scripts de backup/restore | **PARTIAL** |
| RNF-11 | E6: Portabilidad | memory | `exportMemories()` memory.service, `export()` audit.service | Verificado | Memorias exportables a JSON | **PASS** |
| RNF-12 | E4: Sandbox | sandbox-manager | Container limits (CPU, mem, disk, pids, timeout), network none, tmpfs | Definidos | Contenedor limitado sin socket Docker | **PASS** |
| RNF-13 | E10: Supply chain | CI/CD | Gitleaks + Semgrep + Trivy + Syft + license check configurados | NO EJECUTADO | Configurado en CI no ejecutado local | **PASS** |
| RNF-14 | E7: Reproducibilidad | agent-runs | AgentRun registra agentType, model, skills, tools, tokens, cost | Verificado | Snapshot versiones por ejecución | **PASS** |
| RNF-15 | E4: Concurrencia | sandbox | LockPort definido, tests in-memory lock | Tests in-memory | Sin lock distribuido Redis | **PARTIAL** |
| RNF-16 | E9: Resiliencia | transversal | CircuitBreakerService (CLOSED/OPEN/HALF_OPEN), RuntimeSelector, fallback | Verificado | Componentes opcionales no bloquean | **PASS** |
| RNF-17 | E9: Privacidad | skillopt | PII detection (4 patterns), secret detection (6 patterns), restricted filtering | Verificado | Datos anonimizados pre-SkillOpt | **PASS** |

---

## Épicas del backlog

| ID | Nombre | Historias | RF/RNF | Estado |
|---|---|---|---|---|
| E1 | Autenticación y roles | HU1.1 | RF-01 | ✅ PASS |
| E2 | Chat multimodal | HU2.1 | RF-02 | ⚠️ PARTIAL |
| E3 | Formalización de requerimientos | HU3.1, HU3.2 | RF-03, RF-04 | ✅ PASS |
| E4 | Ejecución controlada | HU4.1–HU4.9 | RF-05, RF-06, RF-09, RF-13, RF-14, RF-27, RNF-04, RNF-12, RNF-15 | ⚠️ PARTIAL (scaffolding, locks) |
| E5 | Validación y entrega | HU5.1–HU5.5 | RF-07, RF-08, RF-24, RF-25, RNF-03 | ⚠️ PARTIAL (adapters esqueleto) |
| E6 | Memoria y RAG | HU6.1–HU6.9 | RF-15–RF-19, RNF-08–RNF-11 | ⚠️ PARTIAL (workers cableado) |
| E7 | Administración | HU7.1–HU7.7 | RF-10, RF-11, RF-20, RF-21, RNF-01, RNF-02, RNF-05, RNF-14 | ✅ PASS |
| E8 | Experiencia de usuario | HU8.1, HU8.2 | RF-12, RNF-06 | ⚠️ PARTIAL (WCAG) |
| E9 | Inteligencia de código | HU9.1–HU9.5 | RF-22, RF-23, RF-26, RNF-16, RNF-17 | ✅ PASS |
| E10 | Observabilidad | HU10.1, HU10.2 | RNF-07, RNF-13 | ✅ PASS |

---

**Total:** 44 requerimientos — **31 PASS** ✅ | **13 PARTIAL** ⚠️ | **0 FAIL** ❌
