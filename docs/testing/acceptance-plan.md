# Plan de Aceptación y Evidencias

## Plataforma InverAI — Fase de Descubrimiento

**Versión:** 1.0 — julio 2026
**Propósito:** Mapear cada criterio de aceptación del documento contractual a tipos de prueba y evidencia requerida.

---

## Estrategia de testing

| Tipo de prueba | Herramienta | Alcance |
|---|---|---|
| Unitarias | Jest / Vitest | Lógica de negocio, servicios, validadores, autorización |
| API / Integración | Jest + Supertest + Testcontainers | Endpoints REST, contratos OpenAPI, flujos completos |
| Frontend / Componentes | Vitest + Testing Library | Componentes React, formularios, temas, accesibilidad |
| End-to-End (E2E) | Playwright | Flujos de usuario completos (chat → requerimiento → PR) |
| Contratos | OpenAPI / Zod schemas | Validación de request/response contra esquemas |
| Seguridad | Scripts + CI/CD | Prompt injection, fuga cross-org, secretos, sandbox escape |
| Performance | k6 / autocannon | Latencia, throughput bajo carga simulada |

---

## Mapeo de criterios de aceptación → pruebas

### MVP: Criterios de aceptación del documento original (Sección 13)

| # | Criterio de aceptación | Prueba unitaria | Prueba API/Integración | Prueba E2E | Seguridad | Evidencia |
|---|---|---|---|---|---|---|
| CA-01 | Cliente crea solicitud con texto, imagen, audio y documento | Componentes de upload + validación de adjuntos | POST /conversations/:id/messages con multipart | Flujo E2E: login → chat → upload 4 tipos de adjunto | Test de MIME spoofing, test de archivo malicioso | Screenshot de chat con adjuntos, respuesta del modelo |
| CA-02 | Plataforma genera requerimiento editable con relación a solicitud original | Generación de prompt + validación de respuesta | POST /requirements/generate | Flujo E2E: chat → generar requerimiento → editar | Test de prompt injection en adjuntos | Requerimiento en UI con vínculo a conversación original |
| CA-03 | Usuario autorizado aprueba requerimiento y asigna repositorio piloto | Lógica de aprobación + asignación | POST /requirements/:id/approve, GET /repositories/authorized | Flujo E2E: analista aprueba y asigna repo | Test de aprobación por rol no autorizado | Requerimiento en estado "approved", repo asignado |
| CA-04 | Agente crea rama, realiza cambio de prueba y abre PR sin tocar main | Lock worktree + creación rama + commit | POST /tasks/:id/execute (interno) | Flujo E2E: tarea → rama → PR | Test de push a main rechazado, test lock worktree | Rama en GitHub, PR abierto, main intacto |
| CA-05 | Agente genera estructura inicial de proyecto desde cero con validaciones y PR | Scaffolding + validaciones | POST /tasks/:id/execute (scaffolding) | Flujo E2E: requerimiento "nuevo proyecto" → scaffolding → PR | Test de sandbox limits, test de no credenciales residuales | PR con estructura base (package.json, tsconfig, tests) |
| CA-06 | PR incluye descripción, archivos, pruebas y advertencias | Formateo de PR body | GitHub API create PR | Verificación en GitHub: body del PR con secciones requeridas | Test de datos sensibles en descripción | Captura de PR en GitHub |
| CA-07 | GitHub bloquea merge sin aprobaciones o con checks fallidos | — | — | Verificar branch protection rules | Test de intento de merge sin approval | Captura de GitHub: "Merging is blocked" |
| CA-08 | Acciones relevantes registradas en auditoría | Registro de audit_event | GET /audit/events con filtros | Verificación de auditoría post-flujo | Test de inmutabilidad de auditoría | Registros audit_events en BD |
| CA-09 | Proveedor/modelo cambiable por configuración sin reescribir | Cambio de adaptador via config | Test de endpoint con proveedor alternativo | Verificación en admin panel | — | Configuración cambiada, endpoint usa nuevo proveedor |

---

### Mapeo RF → Pruebas

| RF | Prueba unitaria | Prueba API/Integración | Prueba E2E | Prueba de seguridad | Evidencia requerida |
|---|---|---|---|---|---|
| RF-01 | AuthService, JwtGuard, RolesGuard | POST /auth/* con JWT inválido/expirado/roles | Login/logout en Playwright | Test acceso cross-org, test JWT tampering | Logs de auth, 401/403 responses |
| RF-02 | FileValidator, MimeValidator | POST /conversations/:id/messages con archivos | Chat multimodal en Playwright | Test MIME spoofing, test antivirus | Adjuntos en Storage, chat en UI |
| RF-03 | RequirementGenerator, PromptBuilder | POST /requirements/generate | Generar requerimiento en Playwright | Test prompt injection en adjuntos | Requerimiento generado, editable |
| RF-04 | IssueLinker | POST /requirements/:id/link-issue | Vincular issue en Playwright | Test repositorio no autorizado | Issue en GitHub vinculado |
| RF-05 | RepositoryAuthorizer | GET /repositories/authorized | Selector de repo en Playwright | Test acceso a repo no autorizado | Lista filtrada en UI |
| RF-06 | SandboxManager, WorktreeLock | POST /tasks/:id/execute (interno) | Rama creada en Playwright | Test lock concurrente, test push main | Rama en GitHub, lock en Redis |
| RF-07 | ValidationRunner | POST /tasks/:id/execute (validación) | Validaciones en Playwright | Test comando malicioso en sandbox | Resultados de lint/test/build |
| RF-08 | PRCreator, PRFormatter | GitHub API (via adapter) | PR visible en Playwright | Test no-duplicación, test datos sensibles | PR en GitHub con descripción |
| RF-09 | MergeBlocker | — | Verificar branch protection | Test push a main, test merge sin permiso | Push rechazado en GitHub |
| RF-10 | ProviderManager, BudgetManager | CRUD /admin/providers, /admin/limits | Admin panel en Playwright | Test API key no visible, test no-admin 403 | Panel admin funcional |
| RF-11 | AuditLogger | GET /audit/events | Ver auditoría en Playwright | Test inmutabilidad, test redacción | Registros audit_events |
| RF-12 | ThemeToggle, SearchBar, FilterPanel | — | UI components en Playwright | — | Screenshots claro/oscuro, responsive |
| RF-13 | ScaffoldingGenerator | POST /tasks/:id/execute (scaffold) | Proyecto nuevo en Playwright | Test sandbox limits | PR con estructura base |
| RF-14 | IncrementalPlanner | POST /tasks/:id/plan | Múltiples PRs en Playwright | Test orden de PRs, test dependencias | Plan documentado, PRs secuenciales |
| RF-15 | MemoryService | POST/GET /memory | — | Test aislamiento cross-project | Memorias en BD con isolation |
| RF-16 | MemoryManager | CRUD /memory/manage | Gestión de memorias en Playwright | Test modificación por rol no autorizado | Memorias versionadas, soft deleted |
| RF-17 | RAGRetriever, HybridSearch | POST /rag/query (interno) | — | Test fuga cross-project, test filtros previos a similitud | Fragmentos con citas, sin cross-project |
| RF-18 | MemoryLinker | — (registro automático) | — | Test trazabilidad completa | memory_links en BD |
| RF-19 | DocumentProcessor, IngestionJob | POST /documents/ingest (job) | — | Test idempotencia, test reintento | Chunks/embeddings, job completado |
| RF-20 | ComponentRegistry | CRUD /admin/components | — | Test bloqueo componente no aprobado | Catálogo poblado |
| RF-21 | SkillCatalog, SkillImporter | CRUD /admin/skills | Skills en Playwright | Test skill no aprobada rechazada, test SkillOpt no modifica | Skill draft → approved |
| RF-22 | GraphifyJob | — (job batch) | — | Test grafo aislado por proyecto | Grafo en Storage |
| RF-23 | McpClient | MCP query (interno) | — | Test aislamiento cross-project | Resultado MCP |
| RF-24 | HermesRuntime | POST /tasks/:id/execute (via Hermes) | — | Test límites de tokens/costo respetados | PR con registro de modelo/tokens |
| RF-25 | PiWorker | Ejecución Pi en sandbox (interno) | — | Test lock worktree, test no-concurrencia | Pi ejecutado, lock adquirido |
| RF-26 | SkillOptJob | — (job batch offline) | — | Test sin credenciales, test no modifica productivas | Candidata generada, PR requerido |
| RF-27 | SandboxManager, ContainerManager | POST/DELETE /sandbox | — | Test escape sandbox, test no credenciales residuales | Contenedor creado/destruido |

---

### Mapeo RNF → Pruebas

| RNF | Tipo de prueba | Método | Evidencia requerida |
|---|---|---|---|
| RNF-01 | Seguridad | Gitleaks scan, test redacción logs, test permisos mínimos | Logs sin secretos, Gitleaks limpio, GH App permissions |
| RNF-02 | Observabilidad | Test de correlation_id en traza completa | Traza OpenTelemetry con correlation_id |
| RNF-03 | Integración | Test idempotencia PR, test reintento job | PR no duplicado, job reintentado |
| RNF-04 | Performance | Test de concurrencia (N tareas simultáneas) | Sin interferencia entre tareas |
| RNF-05 | Arquitectura | Test cambio de adaptador sin modificar lógica | Configuración cambiada, sistema operativo |
| RNF-06 | E2E | Test de estados UI, test de mensajes de error, test de confirmación | Screenshots de todos los estados |
| RNF-07 | Observabilidad | Test de métricas exportables, test dashboard | Endpoint /metrics, dashboard Grafana |
| RNF-08 | Seguridad | Test de búsqueda sin fuga cross-project | Sin resultados de otro proyecto |
| RNF-09 | Observabilidad | Test de métricas RAG (precisión, cobertura, latencia) | Métricas RAG en dashboard |
| RNF-10 | Integración | Test kill worker + reencolado, test backup/restore | Estado confirmado intacto |
| RNF-11 | Arquitectura | Test exportación/importación de embeddings y memorias | Archivos exportados, import exitoso |
| RNF-12 | Seguridad | Test de límites de contenedor, test de red restringida | Límites aplicados, conectividad restringida |
| RNF-13 | Seguridad CI/CD | Semgrep + Gitleaks + Trivy + Syft + Grype en pipeline | Reportes limpios |
| RNF-14 | Observabilidad | Test de snapshot de versiones por ejecución | Registro de versiones completo |
| RNF-15 | Integración | Test de lock exclusivo, test liberación post-fallo | Un escritor, lock liberado |
| RNF-16 | Integración | Test de tarea sin Graphify, sin Pi, sin SkillOpt | Tarea completada con componentes caídos |
| RNF-17 | Seguridad | Test de pipeline de anonimización, test Gitleaks post-anonimización | Datos anonimizados, sin secretos |

---

## Pruebas obligatorias (Según AGENTS.md sección 15)

| Prueba | Tipo | Herramienta | Cobertura (RF/RNF) | Estado plan |
|---|---|---|---|---|
| Roles y permisos | API + Seguridad | Jest + Supertest | RF-01, RF-09 | Planificado |
| Acceso cruzado entre organizaciones | API + Seguridad | Jest + Supertest | RF-01, RNF-08 | Planificado |
| Acceso cruzado entre proyectos | API + Seguridad | Jest + Supertest | RF-15, RNF-08 | Planificado |
| RLS | BD + Seguridad | SQL scripts | RF-01, RNF-08 | Planificado |
| Idempotencia | Integración | Jest + BullMQ | RF-08, RNF-03 | Planificado |
| Concurrencia | Integración | Jest + paralelismo | RF-06, RNF-15 | Planificado |
| Locks de worktrees | Integración | Redis lock tests | RF-06, RNF-15 | Planificado |
| Reintentos | Integración | Jest + BullMQ | RF-19, RNF-03, RNF-10 | Planificado |
| Caída de workers | Integración | Kill process + verify | RNF-10 | Planificado |
| Recuperación de colas | Integración | BullMQ tests | RNF-10 | Planificado |
| Prompt injection | Seguridad | Playwright + scripts | RF-02, RF-03, RF-17 | Planificado |
| Manejo de secretos | Seguridad | Gitleaks + redaction tests | RNF-01 | Planificado |
| Límites de costos | Integración | Presupuesto exhaust + verify | RF-10, RF-24 | Planificado |
| Pull requests duplicados | Integración | Double execution test | RF-08, RNF-03 | Planificado |
| Sandbox | Seguridad | Container inspection | RF-27, RNF-12 | Planificado |
| Eliminación y retención | Integración | Soft delete + retention tests | RF-16 | Planificado |
| Backup y restauración | Operaciones | pg_dump/pg_restore | RNF-10 | Planificado |

---

## Definición de NO EJECUTADA

Una prueba listada como "No Ejecutada" cuando:
1. El código de prueba existe en el repositorio.
2. No ha sido ejecutada en el ambiente actual.
3. No hay reporte de resultados disponible.

Formato de reporte: `[NO EJECUTADA] TestName — razón: (pendiente de CI / ambiente no disponible / bloqueada por HU-X.Y no implementada)`

---

## Evidencia esperada por fase

### Fase 0 (Descubrimiento)

| Artefacto | Estado | Evidencia |
|---|---|---|
| catalog.md con 27 RF + 17 RNF | COMPLETADO | Este documento |
| traceability-matrix.md | COMPLETADO | Este documento |
| permissions-matrix.md | COMPLETADO | Este documento |
| pending-decisions.md (15 decisiones) | COMPLETADO | Este documento |
| threat-model.md (STRIDE) | COMPLETADO | Este documento |
| epics-and-stories.md (10 épicas, 49 historias) | COMPLETADO | Este documento |
| acceptance-plan.md | COMPLETADO | Este documento |

### Fase 1 (Pruebas)

- Unit tests: mínimo 80% cobertura en services y guards de auth, conversations, requirements.
- API tests: todos los endpoints con happy path + casos negativos.
- E2E tests: flujo login → chat → requerimiento → aprobación.
- Seguridad: Gitleaks limpio, Semgrep sin hallazgos altos/críticos.

### Fase 2 (Pruebas)

- Integración: flujo completo tarea → sandbox → rama → commit → PR.
- Seguridad: tests de escape sandbox, prompt injection, locks.
- Idempotencia: tests de no-duplicación de PR, jobs.

### Fase 3 (Pruebas)

- API tests: panel admin completo.
- Seguridad: tests de RLS, acceso cross-org con datos reales.
- Auditoría: verificación de inmutabilidad.
- Backup: restore funcional probado.

### Fase 4 (Pruebas)

- Integración: multi-proveedor, fallback.
- Performance: pruebas de carga con múltiples tareas concurrentes.
- Métricas: dashboard con datos de producción simulada.

---

_Próximo paso: Ejecutar Fase 1 — implementación de HU0.1 (monorepo) y HU1.1 (auth) cuando las decisiones D01-D08 estén aprobadas._
