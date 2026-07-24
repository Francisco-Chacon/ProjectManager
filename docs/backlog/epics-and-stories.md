# Backlog: Épicas e Historias

## Plataforma InverAI — Fase de Descubrimiento

**Versión:** 1.0 — julio 2026
**Fases del plan de implementación:** Fase 0 (Descubrimiento) → Fase 1 (Chat y requerimientos) → Fase 2 (Agente GitHub) → Fase 3 (Gobierno y skills) → Fase 4 (Escalamiento)
**Total de épicas:** 10
**Total de historias:** 49

---

## Épica 0 — Fundación del proyecto (Fase 0: Descubrimiento)

**Objetivo:** Setup del monorepo, tooling, CI/CD base y entornos de desarrollo.

| ID | Historia | Prioridad | Estado | Dependencias |
|---|---|---|---|---|
| HU0.1 | Inicializar monorepo con pnpm + Turborepo + TypeScript estricto + ESLint + Prettier | Crítica | PENDIENTE | — |
| HU0.2 | Crear estructura de directorios (apps, services, jobs, packages, infra, docs) | Crítica | PENDIENTE | HU0.1 |
| HU0.3 | Configurar Docker Compose base (PostgreSQL, Redis, MinIO) con redes separadas | Crítica | PENDIENTE | HU0.1 |
| HU0.4 | Configurar Prisma ORM con migración inicial y esquema base | Crítica | PENDIENTE | HU0.3 |
| HU0.5 | Configurar CI/CD en GitHub Actions con lint, typecheck, test, Semgrep, Gitleaks | Alta | PENDIENTE | HU0.1 |
| HU0.6 | Configurar OpenTelemetry + Pino para logs estructurados y trazas | Alta | PENDIENTE | HU0.1 |
| HU0.7 | Crear artefactos obligatorios: SECURITY.md, CONTRIBUTING.md, CHANGELOG.md | Alta | PENDIENTE | — |

---

## Épica 1 — Autenticación y roles (Fase 1)

**Objetivo:** Login/logout, gestión de sesiones, roles básicos.

| ID | Historia | Prioridad | RF/RNF | Estado |
|---|---|---|---|---|
| HU1.1 | Implementar autenticación con Supabase Auth (login, logout, refresh) | Crítica | RF-01 | PENDIENTE |
| HU1.2 | Implementar middleware de autorización en NestJS (JWT validation + RBAC) | Crítica | RF-01 | PENDIENTE |
| HU1.3 | Implementar modelo de roles RBAC con los 6 roles definidos | Crítica | RF-01 | PENDIENTE |
| HU1.4 | Implementar reglas ABAC contextuales (org, proyecto, repo, clasificación) | Alta | RF-01 | PENDIENTE |
| HU1.5 | Implementar pantalla de login y protección de rutas en frontend | Alta | RF-01 | PENDIENTE |

---

## Épica 2 — Chat multimodal (Fase 1)

**Objetivo:** Conversaciones con texto, audio, imágenes y documentos.

| ID | Historia | Prioridad | RF/RNF | Estado |
|---|---|---|---|---|
| HU2.1 | Implementar interfaz de chat con React + shadcn/ui (mensajes, scroll, loading) | Alta | RF-12 | PENDIENTE |
| HU2.2 | Implementar upload de adjuntos con validación (formato, MIME, tamaño, hash) | Alta | RF-02 | PENDIENTE |
| HU2.3 | Integrar ObjectStoragePort con Supabase Storage para almacenamiento de adjuntos | Alta | RF-02 | PENDIENTE |
| HU2.4 | Implementar transcripción de audio via ModelProviderPort | Media | RF-02 | PENDIENTE |
| HU2.5 | Implementar procesamiento multimodal de imágenes via ModelProviderPort | Media | RF-02 | PENDIENTE |
| HU2.6 | Implementar API de conversaciones y mensajes (NestJS) | Alta | RF-02 | PENDIENTE |

---

## Épica 3 — Formalización de requerimientos (Fase 1)

**Objetivo:** Conversión de solicitudes informales en requerimientos formales editables.

| ID | Historia | Prioridad | RF/RNF | Estado |
|---|---|---|---|---|
| HU3.1 | Implementar generación de requerimiento via IA (prompt estructurado + modelo) | Alta | RF-03 | PENDIENTE |
| HU3.2 | Implementar interfaz de requerimiento editable (React Hook Form + Zod) | Alta | RF-03 | PENDIENTE |
| HU3.3 | Implementar flujo de aprobación de requerimientos (draft → review → approved) | Alta | RF-03 | PENDIENTE |
| HU3.4 | Implementar vinculación requerimiento ↔ issue en GitHub | Media | RF-04 | PENDIENTE |
| HU3.5 | Implementar API de requerimientos (NestJS CRUD + aprobación + vinculación) | Alta | RF-03, RF-04 | PENDIENTE |

---

## Épica 4 — Ejecución controlada (Fase 2)

**Objetivo:** Sandboxes, ramas, edición, scaffolding, commits y PR obligatorio.

| ID | Historia | Prioridad | RF/RNF | Estado |
|---|---|---|---|---|
| HU4.1 | Implementar gestión de repositorios autorizados (admin habilita/deshabilita) | Alta | RF-05 | PENDIENTE |
| HU4.2 | Implementar selector de repositorio en frontend con permisos | Alta | RF-05 | PENDIENTE |
| HU4.3 | Implementar sandbox-manager: crear/destruir contenedores efímeros con límites | Crítica | RF-27, RNF-12 | PENDIENTE |
| HU4.4 | Implementar clonación de repositorio en sandbox y creación de rama de trabajo | Crítica | RF-06 | PENDIENTE |
| HU4.5 | Implementar lock distribuido de worktree via Redis | Crítica | RF-06, RNF-15 | PENDIENTE |
| HU4.6 | Implementar ejecución de comandos en sandbox con allowlist | Crítica | RF-07, RF-27 | PENDIENTE |
| HU4.7 | Implementar AgentRuntimePort + adaptador OpenCode (runtime principal piloto) | Crítica | RF-24 | PENDIENTE |
| HU4.8 | Implementar scaffolding de proyectos nuevos desde cero | Alta | RF-13 | PENDIENTE |
| HU4.9 | Implementar planificación de entregas incrementales (división en múltiples PRs) | Alta | RF-14 | PENDIENTE |

---

## Épica 5 — Validación automática y entrega (Fase 2)

**Objetivo:** Pruebas, lint, build, seguridad en sandbox y creación de PR.

| ID | Historia | Prioridad | RF/RNF | Estado |
|---|---|---|---|---|
| HU5.1 | Implementar ejecución de validaciones (lint, typecheck, build, test) en sandbox | Alta | RF-07 | PENDIENTE |
| HU5.2 | Implementar registro de resultados de validaciones | Alta | RF-07 | PENDIENTE |
| HU5.3 | Implementar GitHubPort: Octokit con permisos mínimos de GitHub App | Crítica | RF-08 | PENDIENTE |
| HU5.4 | Implementar creación de commits y push a rama de trabajo | Crítica | RF-08 | PENDIENTE |
| HU5.5 | Implementar creación de pull request con descripción, pruebas, riesgos y archivos | Crítica | RF-08 | PENDIENTE |
| HU5.6 | Implementar idempotencia en creación de PR (no duplicar) | Alta | RNF-03 | PENDIENTE |
| HU5.7 | Implementar protección contra merge/push a main (doble capa) | Crítica | RF-09 | PENDIENTE |

---

## Épica 6 — Memoria y RAG (Fase 2-3)

**Objetivo:** Memoria persistente tipo Engram y recuperación RAG con filtros de autorización.

| ID | Historia | Prioridad | RF/RNF | Estado |
|---|---|---|---|---|
| HU6.1 | Implementar memory-service: entidades, tipos de memoria y modelo lógico | Alta | RF-15 | PENDIENTE |
| HU6.2 | Implementar ciclo de vida de memorias (captura, clasificación, indexación, consolidación) | Alta | RF-15 | PENDIENTE |
| HU6.3 | Implementar pgvector para embeddings y búsqueda por similitud | Alta | RF-15, RF-17 | PENDIENTE |
| HU6.4 | Implementar búsqueda híbrida (textual + vectorial + metadatos + filtros) | Alta | RF-17 | PENDIENTE |
| HU6.5 | Implementar filtros de autorización pre-consulta (RLS + app-level) | Crítica | RNF-08 | PENDIENTE |
| HU6.6 | Implementar interfaz de gestión de memorias (consultar, corregir, aprobar, archivar) | Media | RF-16 | PENDIENTE |
| HU6.7 | Implementar registro de fragmentos RAG utilizados por ejecución | Media | RF-18 | PENDIENTE |
| HU6.8 | Implementar jobs asíncronos de procesamiento de documentos (BullMQ) | Alta | RF-19 | PENDIENTE |
| HU6.9 | Implementar idempotencia y reintentos en procesamiento de documentos | Alta | RF-19, RNF-10 | PENDIENTE |

---

## Épica 7 — Administración y gobierno (Fase 3)

**Objetivo:** Panel admin, límites, costos, skills, auditoría.

| ID | Historia | Prioridad | RF/RNF | Estado |
|---|---|---|---|---|
| HU7.1 | Implementar panel de administración (gestión de proveedores) | Alta | RF-10 | PENDIENTE |
| HU7.2 | Implementar gestión de límites y presupuestos por org/proyecto/rol | Alta | RF-10 | PENDIENTE |
| HU7.3 | Implementar auditoría inmutable (audit_events) | Alta | RF-11, RNF-02 | PENDIENTE |
| HU7.4 | Implementar consulta y exportación de auditoría | Media | RF-11 | PENDIENTE |
| HU7.5 | Implementar catálogo de componentes externos (component_registry) | Alta | RF-20 | PENDIENTE |
| HU7.6 | Implementar registro de versiones por ejecución (reproducibilidad) | Alta | RNF-14 | PENDIENTE |
| HU7.7 | Implementar SecretManagerPort (gestión segura de secretos) | Crítica | RNF-01 | PENDIENTE |

---

## Épica 8 — Experiencia de usuario (Fase 1-3, transversal)

**Objetivo:** Tema claro/oscuro, responsive, búsqueda, filtros, notificaciones, estados.

| ID | Historia | Prioridad | RF/RNF | Estado |
|---|---|---|---|---|
| HU8.1 | Implementar tema claro/oscuro con next-themes + Tailwind | Media | RF-12 | PENDIENTE |
| HU8.2 | Implementar diseño responsive (mobile-first) | Media | RF-12 | PENDIENTE |
| HU8.3 | Implementar búsqueda textual en conversaciones y requerimientos | Media | RF-12 | PENDIENTE |
| HU8.4 | Implementar filtros por estado, fecha, proyecto, prioridad | Media | RF-12 | PENDIENTE |
| HU8.5 | Implementar notificaciones en tiempo real (SSE/WebSocket) | Media | RF-12, RNF-06 | PENDIENTE |
| HU8.6 | Implementar estados claros (loading, empty, error, success) y confirmaciones | Media | RNF-06 | PENDIENTE |

---

## Épica 9 — Inteligencia de código (Fase 3-5, opcional)

**Objetivo:** Graphify, codebase-memory-mcp, SkillOpt, skills versionadas.

| ID | Historia | Prioridad | RF/RNF | Estado |
|---|---|---|---|---|
| HU9.1 | Implementar importación y versionado de skills (catálogo) | Alta | RF-21 | PENDIENTE |
| HU9.2 | Implementar flujo de aprobación de skills (draft → review → sandbox test → approved) | Alta | RF-21 | PENDIENTE |
| HU9.3 | Implementar graphify-job (generación de grafo por proyecto) | Baja | RF-22 | PENDIENTE |
| HU9.4 | Implementar codebase-memory-mcp service (índice MCP de código) | Media | RF-23 | PENDIENTE |
| HU9.5 | Implementar skillopt-job (optimización offline de skills) | Baja | RF-26 | PENDIENTE |
| HU9.6 | Implementar adaptador Pi Worker (AgentRuntimePort) | Media | RF-25 | PENDIENTE |
| HU9.7 | Implementar circuit breaker para componentes opcionales | Alta | RNF-16 | PENDIENTE |
| HU9.8 | Implementar pipeline de anonimización para SkillOpt | Media | RNF-17 | PENDIENTE |

---

## Épica 10 — Observabilidad y seguridad (Fase 1-4, transversal)

**Objetivo:** Métricas, dashboards, trazabilidad, supply chain, secretos.

| ID | Historia | Prioridad | RF/RNF | Estado |
|---|---|---|---|---|
| HU10.1 | Implementar métricas Prometheus y dashboards Grafana | Alta | RNF-07 | PENDIENTE |
| HU10.2 | Implementar trazas distribuidas con OpenTelemetry | Alta | RNF-02 | PENDIENTE |
| HU10.3 | Implementar pipeline de seguridad CI/CD (Semgrep, Gitleaks, Trivy, Syft, Grype) | Alta | RNF-13 | PENDIENTE |
| HU10.4 | Implementar redacción automática de secretos en logs | Alta | RNF-01 | PENDIENTE |
| HU10.5 | Implementar health checks y readiness checks en todos los servicios | Media | — | PENDIENTE |
| HU10.6 | Implementar backups de PostgreSQL con restauración probada | Alta | RNF-10 | PENDIENTE |

---

## Plan de entregas incrementales (resumen por fase)

### Fase 0 — Fundación (semanas 1-2)

- HU0.1–HU0.7
- **Entregable:** Monorepo funcional, Docker Compose base, CI/CD pipeline, tooling.

### Fase 1 — Chat y requerimientos (semanas 3-6)

- HU1.1–HU1.5, HU2.1–HU2.6, HU3.1–HU3.5, HU8.1–HU8.6, HU10.1–HU10.2
- **Entregable:** Login, chat multimodal, generación de requerimientos, temas UI.

### Fase 2 — Agente GitHub (semanas 7-12)

- HU4.1–HU4.9, HU5.1–HU5.7, HU6.1–HU6.9, HU10.4, HU10.6
- **Entregable:** Sandbox, ramas, commits, PR obligatorio, memoria inicial, RAG básico.

### Fase 3 — Gobierno y skills (semanas 13-16)

- HU7.1–HU7.7, HU9.1–HU9.2, HU9.7, HU10.3, HU10.5
- **Entregable:** Panel admin, auditoría, límites, catálogo de skills versionado.

### Fase 4 — Escalamiento (semanas 17-20)

- HU9.3–HU9.6, HU9.8, optimizaciones y métricas avanzadas
- **Entregable:** Graphify, MCP, SkillOpt, Pi worker, multi-proveedor.

---

## Criterio de Done por historia

Toda historia debe cumplir:

1. Código implementado con tipado estricto.
2. Pruebas unitarias cubriendo happy path + casos negativos.
3. Pruebas de integración/API cuando aplique.
4. Validación de lint + typecheck pasando.
5. Revisión de seguridad (gitleaks, semgrep sin hallazgos críticos).
6. Matriz de trazabilidad actualizada.
7. PR reviewable (no merge automático).
8. Documentación de API actualizada (si aplica).

---

**Total historias:** 49 historias en 10 épicas. El backlog completo cubre los 27 RF y 17 RNF definidos en el catálogo.
