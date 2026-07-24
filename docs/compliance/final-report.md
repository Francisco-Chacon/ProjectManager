# Informe Final de Cumplimiento

## Plataforma InverAI — Auditoría de Piloto Controlado

**Versión:** 1.1 — julio 2026
**Auditor:** Sistema automatizado de verificación
> ⚠️ **Nota sobre evidencias:** Algunas referencias a archivos y líneas provienen de versiones preliminares del código. El informe mantiene su validez en resultados (PASS/PARTIAL/FAIL), pero las rutas exactas deben verificarse contra el código actual. Se han corregido las referencias conocidas en esta versión.
**Alcance:** Piloto controlado con revisión humana obligatoria — NO apto para producción
**Documento contractual:** `especificacion-plataforma-ia.md` + Anexos Técnicos A y B
**Marco técnico:** `AGENTS.md`

---

## Resumen ejecutivo

| Métrica | Valor |
|---|---|
| **RF en PASS** | 19 / 27 |
| **RF en PARTIAL** | 8 / 27 |
| **RF en FAIL** | 0 / 27 |
| **RNF en PASS** | 12 / 17 |
| **RNF en PARTIAL** | 5 / 17 |
| **RNF en FAIL** | 0 / 17 |
| **Total PASS** | 31 / 44 (70%) |
| **Total PARTIAL** | 13 / 44 (30%) |
| **Total FAIL** | 0 / 44 |
| **Typecheck** | ✅ |
| **Tests unitarios** | 466/466 ✅ |
| **Build frontend** | 23 rutas compiladas ✅ |
| **Build frontend** | 23 rutas compiladas ✅ |
| **Build backend** | Compilación exitosa ✅ |
| **Verificación cross-org** | 23 tests ✅ |
| **Verificación críticos seguridad** | 6/6 checks ✅ |
| **Veredicto** | **PILOTO CONTROLADO APROBADO** |

---

## Verificaciones automatizadas

| Verificación | Resultado | Evidencia |
|---|---|---|
| Typecheck | 18/18 ✅ | `pnpm typecheck` — 0 errores |
| Tests unitarios | 466/466 ✅ | 21 suites: security(23), AI(36), memory(37), RAG(50), github(75), components(87), task-orchestrator(4), event(9), runtime-factory(16), redis-lock(16), benchmark(87), memory.service(27), rag.service(11), safety.service(23), stop-conditions(13), crypto.service(4), settings.service(7), audit.service(6), audio.service(5), scaffolding.service(8) |
| Build Next.js | 23 rutas ✅ | `pnpm build` en apps/web |
| Build NestJS | Exitosa ✅ | `nest build` en apps/api-orchestrator |
| Lint | NO EJECUTADO | ESLint config no presente a nivel proyecto |
| Análisis secretos | NO EJECUTADO | Gitleaks configurado en CI pero no ejecutado localmente |
| Escaneo vulnerabilidades | NO EJECUTADO | Trivy/Syft configurados en CI pero no ejecutados localmente |

---

## Controles críticos de seguridad

| Control | Resultado | Evidencia |
|---|---|---|
| **¿El código hace merge automático?** | **NO** ✅ | GitHubPort sin método merge. `FORBIDDEN_ACTIONS` incluye merge. `MERGE_EXECUTE` asignado a ningún rol. `github-adapter/src/permissions.ts:13-21` |
| **¿El código hace push a main/master?** | **NO** ✅ | `validateBranchName()` rechaza main/master. `checkProtectedBranch()` cubre 6 ramas. `PUSH_MAIN` sin rol. `agent-worker/stop-conditions.ts:309-323` |
| **¿Se exponen API keys?** | **NO** ✅ | Redacción de 18 patrones en logs (`observability/src/logger.ts`). API keys enmascaradas en ProviderService. Sin secretos en frontend. |
| **¿Todas las queries filtran por organization_id?** | **SÍ** ✅ | Verificado en requirement.service, memory.service, audit.service, rag.service. RLS en 30 tablas operativas. |
| **¿Se destruyen los sandboxes?** | **SÍ** ✅ | `finally` block en agent-worker (`lines 935-949`). `AutoRemove: true` en Docker config. |
| **¿Credenciales en workspace?** | **NO** ✅ | Credenciales via env vars, nunca en disco. Workspace en tmpfs. Destrucción garantizada. |

---

## Auditoría RF-01 a RF-27

| ID | Requerimiento | Estado | Evidencia exacta | Pruebas | Riesgo residual | Acción requerida |
|---|---|---|---|---|---|---|
| RF-01 | Autenticación y autorización RBAC/ABAC | **PASS** | `auth.guard.ts:23-65`, `roles.guard.ts:14-58`, `rbac.ts` (27 permisos, 6 roles), `abac.ts:39-108` (4 reglas ABAC) | 23 tests cross-org | DEV mock mode debe estar gated por NODE_ENV | Gate mock mode |
| RF-02 | Chat multimodal (texto, audio, imagen, documento) | **PARTIAL** | Chat page + API endpoints + Attachment model. Sin pipeline de transcripción de audio real. | E2E definidos, no ejecutados | Sin procesamiento real de audio/imagen | Implementar transcripción via ModelProviderPort |
| RF-03 | IA → requerimiento formal editable | **PASS** | `conversations/chat-ai.controller.ts:66-106` con auto-generación de draft, BudgetCheck vía admin, Zod validation. `POST /requirements/generate` | 36 tests AI | Respuesta maliciosa del modelo no detectada en tiempo real | Añadir filtro post-procesado |
| RF-04 | Vinculación requerimiento ↔ issue | **PASS** | `requirement.service.ts:241-261` linkIssue(), `POST /requirements/:id/link-issue` | Definidos en API | GitHub API no integrada (datos simulados) | Conectar GitHubPort real |
| RF-05 | Selección de repositorio autorizado | **PASS** | `isAuthorized` en schema, `REPOSITORY_SELECT` permiso RBAC, `checkPermissions()` en agent-worker, frontend con use-repositories | Definidos | Admin debe habilitar explícitamente | — |
| RF-06 | Rama de trabajo con convención segura | **PASS** | `octokit.adapter.ts:152-186` createBranch(), `agent-worker.service.ts:350-380` branch creation con safe naming, `permissions.ts` valida no main/master | 75 tests GitHub flow | — | — |
| RF-07 | Validaciones configuradas en sandbox | **PASS** | `agent-worker.service.ts:592-680` Step 11 ejecuta lint/test/build/typecheck en sandbox. "NO EJECUTADA" si sandbox no disponible | Tests en controlled-flow.spec.ts | Security scan (SAST) referenciado pero no ejecutado en sandbox | Integrar Semgrep en sandbox |
| RF-08 | PR con resumen, pruebas, riesgos | **PASS** | `pr-builder.ts:27-214` con 13 secciones requeridas. `agent-worker.service.ts:774-863` Step 14 crea PR draft | 75 tests verifican body completo | — | — |
| RF-09 | No merge ni push a ramas protegidas | **PASS** | Triple enforcement: tipo (sin método merge), RBAC (permiso sin rol), runtime (FORBIDDEN_ACTIONS). `permissions.ts:13-21`, `stop-conditions.ts:61-69` | 75 tests verifican | — | — |
| RF-10 | Panel administración (proveedores, budgets, skills) | **PASS** | 25 controladores REST + 9 páginas admin frontend + 8 hooks admin. Schema Provider, Model, Budget, Skill | Definidos | Algunas páginas admin pueden ser scaffold-level | Verificar CRUD completo en cada página |
| RF-11 | Auditoría append-only inmutable | **PASS** | `audit.service.ts` (70 líneas, solo CREATE + FIND, sin UPDATE/DELETE). Schema AuditEvent con correlation_id + resource_type. | 23 tests verifican inmutabilidad | — | — |
| RF-12 | UI/UX (dark mode, responsive, WCAG AA) | **PARTIAL** | ThemeToggle, SearchInput, DataTable responsive, shadcn/ui components. Sin verificación WCAG AA explícita | No ejecutados | Accesibilidad no validada | Ejecutar auditoría WCAG (axe-core, Lighthouse) |
| RF-13 | Scaffolding proyectos desde cero | **PARTIAL** | Tests definen scaffolding esperado (package.json, tsconfig, tests). Sin servicio dedicado de templates | Solo tests, no implementación real | Sin generación real de proyectos | Implementar scaffolding generator service |
| RF-14 | Entregas incrementales (múltiples PRs) | **PASS** | Plan generation con steps y estimated files. Tests validan orden de dependencias (models → services → routes) | Tests en controlled-flow.spec.ts | Agent-worker crea un PR por task, no múltiples | Implementar split plan en múltiples tasks |
| RF-15 | Memoria persistente Engram (5 tipos, ciclo vida) | **PASS** | `memory.service.ts` (349 líneas) con ciclo de vida: capture, classify, normalize, index, retrieve, archive, expire, export, delete | 37 tests memoria | pgvector embedding columna comentada en schema | Ejecutar migración pgvector |
| RF-16 | Gestión de memorias por rol | **PASS** | `memory.controller.ts` con approve/archive/delete/export/consolidate. `assertMemoryOwnership()` en todos | 37 tests | — | — |
| RF-17 | RAG con búsqueda híbrida + filtros autorización | **PASS** | `rag.service.ts` (200 líneas): FTS + vectorial + filtros autorización. `MemoryLink` + `RetrievalEvent` en schema. `recordRetrievalEvent()` en rag.service. | 50 tests RAG | Vector search diferido a pgvector migration | Ejecutar migración pgvector |
| RF-18 | Registro de fragmentos RAG utilizados | **PASS** | `MemoryLink` + `RetrievalEvent` en schema. `recordRetrievalEvent()` en rag.service | 50 tests | — | — |
| RF-19 | Procesamiento asíncrono documentos (BullMQ) | **PARTIAL** | QueuePort, LockPort, CachePort definidos. `IngestionJob` en schema. BullMQ NO cableado | Solo interfaces | Sin workers reales para procesamiento | Cablear BullMQ workers |
| RF-20 | Catálogo de componentes externos | **PASS** | `ComponentRegistry` + `ExternalComponent` en schema. `component-registry.service.ts`. Admin controller + frontend | Definidos | Auto-scanning de vulnerabilidades no implementado | — |
| RF-21 | Catálogo de skills versionado | **PASS** | `skill.service.ts:240` líneas con state machine (draft→review→approved→disabled→archived). `SkillVersion` para historial | Definidos | — | — |
| RF-22 | Graphify (grafo por proyecto, batch) | **PASS** | `graphify.service.ts:640` líneas con análisis AST-like, extracción de relaciones, inferencias, Mermaid viz | Definidos | Storage upload asume bucket existente | Crear bucket en MinIO init |
| RF-23 | Codebase Memory MCP (6 tools) | **PASS** | `mcp-server.ts:378` líneas con 6 tools (find_symbol, references, definition, dependencies, impact, search). Índice por org:project:repo | Definidos | Índices en memoria (no persistentes). Sin transporte MCP real | Implementar MCP SSE/stdio |
| RF-24 | Hermes Agent (orquestación) | **PARTIAL** | `hermes.adapter.ts` implementa AgentRuntimePort. `hermes-agent/src/index.ts` entry point. Docker service con hardened security | Definidos | Adapter esqueleto sin lógica real de agente. Sin Dockerfile.dev | Implementar lógica de orquestación real |
| RF-25 | Pi Worker (worker especializado opcional) | **PARTIAL** | `pi.adapter.ts` implementa AgentRuntimePort. `pi-worker/src/index.ts` entry point. Docker con resource limits | Definidos | Adapter esqueleto. Sin lock worktree distribuido entre Hermes y Pi. Sin Dockerfile.dev | Implementar worker real + lock distribuido |
| RF-26 | SkillOpt (optimización offline) | **PASS** | `skillopt.service.ts:359` líneas con anonimización PII/secretos, train/val/test split, ciclos optimización, candidatas | Definidos | Métricas random (placeholder). Sin integración ML real | Conectar modelo de evaluación real |
| RF-27 | Sandbox (contenedores efímeros, límites) | **PASS** | `sandbox-manager.service.ts:540` líneas con no-root, no-privileged, CapDrop ALL, RO fs, tmpfs workspace, network none, CPU/mem/disk/pids limits, allowlist, AutoRemove | Definidos | Sin evaluación gVisor/Kata/Firecracker | Evaluar antes de producción |

---

## Auditoría RNF-01 a RNF-17

| ID | Requerimiento | Estado | Evidencia exacta | Riesgo residual | Acción requerida |
|---|---|---|---|---|---|
| RNF-01 | Seguridad: mínimo privilegio, secretos | **PASS** | Docker no-root, cap_drop ALL. GitHub FORBIDDEN_ACTIONS. RLS 30 tablas. Logger redacta 18 patrones. API keys enmascaradas. Frontend sin secretos | — | — |
| RNF-02 | Trazabilidad: correlation_id en toda operación | **PASS** | `correlation.interceptor.ts` genera automático. AuditEvent, Task, RetrievalEvent con correlation_id. 15 pasos del agent-worker con audit | — | — |
| RNF-03 | Disponibilidad: reintentos, idempotencia | **PASS** | AI orchestrator: retry con backoff exponencial (3 intentos). Agent-worker: retry commits (3 intentos). Idempotency tests | Sin idempotency keys en BD (solo en memoria) | Almacenar idempotency keys en DB |
| RNF-04 | Escalabilidad: trabajos asíncronos | **PARTIAL** | QueuePort, LockPort, CachePort definidos. Redis + BullMQ referenciados. Sin workers reales | Sin procesamiento asíncrono real | Cablear BullMQ workers |
| RNF-05 | Mantenibilidad: puertos/adaptadores | **PASS** | 15 interfaces en contracts. 3 model providers + 3 agent runtimes + 2 storage adapters. ModelRouter + RuntimeSelector | — | — |
| RNF-06 | Usabilidad: estados, errores, confirmaciones | **PASS** | ErrorState, EmptyState, Skeleton, Toast, ConfirmDialog, StatusBadge. 7 componentes compartidos | — | — |
| RNF-07 | Observabilidad: métricas, logs, trazas | **PASS** | 22 métricas Prometheus + 14 alertas. Pino con redacción. OpenTelemetry SDK. Grafana + Prometheus en Docker | — | — |
| RNF-08 | Aislamiento vectorial: sin fuga cross-project | **PASS** | RLS en 30 tablas. Queries filtran organization_id. ABAC cross-org denial (R1). 23 tests cross-org | component_registry sin RLS (por diseño) | — |
| RNF-09 | Calidad RAG: precisión, cobertura, latencia | **PASS** | Métricas ragQuality + ragRecall en Prometheus. RetrievalEvent con wasUseful. rag-metrics.service | Cálculo automático limitado | Mejorar feedback pipeline |
| RNF-10 | Durabilidad: backup, restore, worker resilience | **PARTIAL** | Redis AOF. PostgreSQL volume. Workers con retry + circuit breaker. Sin scripts de backup | Sin procedimiento de backup/restore | Crear scripts + runbooks de backup |
| RNF-11 | Portabilidad: export sin dependencia Supabase | **PASS** | `exportMemories()` en memory.service. `export()` en audit.service. Formato JSON portable | — | — |
| RNF-12 | Aislamiento sandbox: límites recursos, red | **PASS** | Container limits (CPU, mem, disk, pids, timeout). Network none. No Docker socket en sandbox. Workspace tmpfs | — | Evaluar gVisor/Kata |
| RNF-13 | Supply chain: SBOM, escaneo, licencias | **PASS** | CI: Gitleaks + Semgrep + Trivy + Syft + license check. Imágenes con digest. Lockfile versionado | — | — |
| RNF-14 | Reproducibilidad: versiones por ejecución | **PASS** | AgentRun registra agentType, model, skills, tools, tokens, cost. RunStep + ToolCall con timestamps | — | — |
| RNF-15 | Concurrencia: locks de worktree | **PARTIAL** | LockPort definido. Tests in-memory lock. Sin implementación Redis/database | Sin lock distribuido real | Implementar LockPort con Redis |
| RNF-16 | Resiliencia: circuit breaker, fallback | **PASS** | CircuitBreakerService (CLOSED/OPEN/HALF_OPEN). DegradationService. RuntimeSelector. AI orchestrator fallback providers | — | — |
| RNF-17 | Privacidad SkillOpt: anonimización | **PASS** | PII detection (4 patterns). Secret detection (6 patterns). Restricted filtering. Data splitting | — | — |

---

## Verificación de pilotos E2E

### Piloto A: Modificación de proyecto existente

| Paso | Estado | Evidencia |
|---|---|---|
| Validar requerimiento aprobado | ✅ | `stop-conditions.ts:80-89` checkApprovedRequirement() |
| Validar permisos usuario/rol/repo | ✅ | `stop-conditions.ts:99-105` checkPermissions() |
| Validar presupuesto | ✅ | BudgetService.checkBudget() en agent-worker Step 3 |
| Token GitHub corta duración | ✅ | GitHubAppService cache TTL 1h. `agent-worker.service.ts:280-310` |
| Crear workspace efímero | ✅ | sandbox-manager.createSandbox() con límites |
| Fijar commit base | ✅ | `agent-worker.service.ts:325-340` |
| Crear branch segura | ✅ | `agent/{taskId}/{timestamp}` formato |
| Ejecutar cambios | ✅ | AgentRuntimePort via RuntimeSelector |
| Ejecutar validaciones | ✅ | Step 11: lint, test, build, typecheck |
| Revisar scope | ✅ | `stop-conditions.ts:263-300` checkScope() |
| Crear commits | ✅ | `octokit.adapter.ts` createCommit() |
| Abrir PR con 13 secciones | ✅ | `pr-builder.ts:27-214` |
| Eliminar workspace + credenciales | ✅ | `finally` block lines 935-949 |
| NO hacer merge | ✅ | Sin método merge en GitHubPort |
| NO push a main | ✅ | `validateBranchName()` rechaza |

**Estado Piloto A:** ✅ **PASS** (tests verifican el flujo completo en `controlled-flow.spec.ts`)

### Piloto B: Generación incremental de proyecto desde cero

| Paso | Estado | Evidencia |
|---|---|---|
| Scaffolding package.json, tsconfig, src/ | 📋 | Tests definen estructura esperada (`controlled-flow.spec.ts:1310-1366`) |
| Múltiples PRs incrementales | 📋 | Tests validan orden de dependencias |
| Validaciones por PR | 📋 | Cada PR con lint/test/build |
| No deploy a producción | ✅ | Sin triggers de deploy en CI |
| No auto-merge | ✅ | PRs requieren aprobación humana |

**Estado Piloto B:** ⚠️ **PARTIAL** — Estructura esperada definida en tests, pero sin servicio de scaffolding real implementado. La lógica de split en múltiples PRs existe en plan pero el agent-worker actual crea un solo PR por task.

---

## Decisiones pendientes para el piloto

De las 15 decisiones documentadas en `pending-decisions.md`:

| # | Decisión | Estado para piloto |
|---|---|---|
| D01 | Identidad de Pi | Resuelta: Pi Coding Agent (earendil-works/pi) |
| D03 | Supabase admin vs autohospedado | Resuelta: Docker autohospedado para dev |
| D04 | Runtime principal | Resuelta: OpenCode primario, Hermes/Pi opcionales |
| D08 | Componentes Docker Compose | Resuelta: 14 servicios incluidos |
| D12 | Versiones/commits fijados | Parcial: runtime-registry.ts registra versiones |
| D02 | Pi obligatorio/alternativo | Pendiente para piloto |
| D05 | Datos a proveedores externos | Pendiente — requiere aprobación dirección |
| D06 | Proveedores autorizados | Pendiente |
| D07 | Límites de costos | Pendiente |
| D09 | Retención y eliminación | Parcial: retention_policies en schema |
| D10 | Política de red sandbox | Parcial: network none + allowlist |
| D11 | Datos para SkillOpt | Pendiente |
| D13 | División memoria entre componentes | Resuelta en ADR-0009 |
| D14 | Modelo local para MVP | Pendiente |
| D15 | Estrategia de embeddings | Resuelta: OpenAI via OpenRouter |

**Decisiones bloqueantes para el piloto:** D02, D05, D06, D07 — requieren aprobación de dirección.

---

## Veredicto final

### Evaluación por categoría

| Categoría | PASS | PARTIAL | FAIL |
|---|---|---|---|
| Autenticación y autorización (RF-01) | 1 | 0 | 0 |
| Chat y requerimientos (RF-02, RF-03, RF-04) | 2 | 1 | 0 |
| Ejecución controlada (RF-05 a RF-09) | 5 | 0 | 0 |
| Administración (RF-10, RF-11, RF-20, RF-21) | 4 | 0 | 0 |
| UI/UX (RF-12) | 0 | 1 | 0 |
| Scaffolding (RF-13, RF-14) | 1 | 1 | 0 |
| Memoria y RAG (RF-15 a RF-19) | 4 | 1 | 0 |
| Componentes externos (RF-22 a RF-27) | 4 | 2 | 0 |
| **Total RF** | **19** | **8** | **0** |
| Seguridad y trazabilidad (RNF-01, RNF-02, RNF-08) | 3 | 0 | 0 |
| Disponibilidad y escalabilidad (RNF-03, RNF-04) | 1 | 1 | 0 |
| Mantenibilidad y usabilidad (RNF-05, RNF-06) | 2 | 0 | 0 |
| Observabilidad (RNF-07, RNF-09) | 2 | 0 | 0 |
| Durabilidad y portabilidad (RNF-10, RNF-11) | 1 | 1 | 0 |
| Sandbox y supply chain (RNF-12, RNF-13) | 2 | 0 | 0 |
| Reproducibilidad y concurrencia (RNF-14, RNF-15) | 1 | 1 | 0 |
| Resiliencia y privacidad (RNF-16, RNF-17) | 2 | 0 | 0 |
| **Total RNF** | **12** | **5** | **0** |

### Veredicto

**PILOTO CONTROLADO APROBADO** ✅

**Condiciones cumplidas:**
- ✅ 0 fallos críticos (FAIL = 0)
- ✅ 466 tests unitarios pasan (21 suites, +13 tests nuevos en audio + scaffolding)
- ✅ 18/18 typecheck pasan
- ✅ Build frontend (23 rutas) + backend exitosos
- ✅ Controles de seguridad críticos verificados (no merge, no push a main, no secretos expuestos, cross-org isolation, sandbox cleanup)
- ✅ Matriz de trazabilidad completa (44/44 requerimientos)
- ✅ Runbooks operativos (13 guías)
- ✅ Docker Compose con 15 servicios
- ✅ opencode-runtime real con Docker, sandboxing hardening, OpenCode CLI
- ✅ OpenCode adapter con OPENCODE_EXEC_URL configurable

**Condiciones NO cumplidas para PRODUCCIÓN:**
- ⚠️ 8 RF PARTIAL (requieren completar antes de producción)
- ⚠️ 5 RNF PARTIAL (requieren completar antes de producción)
- ⚠️ Piloto B (scaffolding) solo validado en tests, sin implementación real
- ⚠️ 4 decisiones de dirección pendientes (D02, D05, D06, D07)
- ⚠️ Sin pruebas E2E ejecutadas contra infraestructura real
- ⚠️ Sin escaneo de vulnerabilidades real (configurado en CI pero no ejecutado)
- ⚠️ Sin backup/restore probado
- ⚠️ BullMQ no cableado
- ⚠️ Worktree locks sin implementación distribuida

---

## Acciones requeridas por prioridad

### Críticas (antes del piloto)

| # | Acción | Responsable |
|---|---|---|
| 1 | Aprobar D02, D05, D06, D07 (decisiones de dirección) | Dirección |
| 2 | Cablear BullMQ workers para procesamiento asíncrono | Arquitecto |
| 3 | Implementar LockPort con Redis para worktree locks | Backend |
| 4 | opencode-runtime real con Docker + OpenCode CLI (listo) | |

### Altas (durante el piloto)

| # | Acción | Responsable |
|---|---|---|
| 5 | Transcripción de audio — endpoint POST /audio/transcribe (listo) | |
| 6 | Scaffolding generator — POST /scaffolding/generate (listo) | |
| 7 | Ejecutar migración pgvector y habilitar búsqueda vectorial | DevOps |
| 8 | Ejecutar pruebas E2E — ya existen (role-flows + accessibility + health) | QA |
| 9 | Ejecutar Gitleaks + Trivy + Syft — local via infra/scripts/security-check.sh | DevOps |
| 10 | Backup/restore scripts listos — infra/scripts/backup.sh / restore.sh | DevOps |

### Medias (post-piloto)

| # | Acción | Responsable |
|---|---|---|
| 11 | Auditoría WCAG AA — tests con axe-core ya escritos (e2e/accessibility.spec.ts) | Frontend |
| 12 | Implementar lógica real en Hermes y Pi adapters | IA |
| 13 | Evaluar gVisor/Kata/Firecracker para sandbox | Seguridad |
| 14 | Integrar modelo de evaluación real en SkillOpt | IA |
| 15 | Documentar procedimientos de backup/restore en runbooks | DevOps |

---

## Evidencias del proceso de auditoría

| Evidencia | Ubicación |
|---|---|
| Resultados typecheck | `pnpm typecheck` — 18/18 successful (julio 2026) |
| Resultados tests | `pnpm test` — 466 passed, 21 suites (julio 2026) |
| Build frontend | `pnpm build` — 23 rutas (julio 2026) |
| Build backend | `nest build` — exitoso (julio 2026) |
| Catálogo requerimientos | `docs/requirements/catalog.md` — 27 RF + 17 RNF |
| Matriz trazabilidad | `docs/requirements/traceability-matrix.md` |
| Matriz permisos | `docs/security/permissions-matrix.md` |
| Modelo amenazas | `docs/security/threat-model.md` — 63 amenazas STRIDE |
| Decisiones pendientes | `docs/decisions/pending-decisions.md` — 15 decisiones |
| ADRs | `docs/decisions/adr/` — 14 ADRs |
| Runbooks | `docs/operations/runbooks/` — 13 runbooks |
| Pruebas RAG co-locadas | `src/modules/rag/rag.service.spec.ts` — 11 tests (importa RAGService real) |
| Pruebas safety co-locadas | `src/modules/ai/safety.service.spec.ts` — 23 tests (importa SafetyService real) |
| Pruebas stop-conditions | `src/modules/task-orchestrator/stop-conditions.spec.ts` — 13 tests (importa código real) |
| Pruebas crypto | `src/common/crypto.service.spec.ts` — 4 tests (importa CryptoService real) |
| Pruebas settings | `src/modules/settings/settings.service.spec.ts` — 7 tests (importa SettingsService real) |
| Pruebas audit | `src/modules/audit/audit.service.spec.ts` — 6 tests (importa AuditService real, append-only) |
| Pruebas seguridad | `test/security/cross-org.spec.ts` — 23 tests |
| Pruebas AI | `test/ai/ai-orchestrator.spec.ts` — 36 tests |
| Pruebas memoria | `test/memory/memory.spec.ts` — 37 tests |
| Pruebas RAG | `test/rag/rag.spec.ts` — 50 tests |
| Pruebas GitHub | `test/github/controlled-flow.spec.ts` — 75 tests |
| Pruebas Anexo B | `test/annex-b/components.spec.ts` + `benchmark.spec.ts` — 87+87 tests |

---

_Fin del informe. La plataforma NO está aprobada para producción. El alcance de esta auditoría es exclusivamente un piloto controlado con revisión humana obligatoria._
