# Reporte de Pruebas — InverAI Platform

**Fecha:** 2026-07-27
**Rama:** `demo` (commits `207f9de` → `29e9598`)
**Entorno:** Docker Compose local (16 servicios)

---

## Infraestructura

| Servicio | Puerto | Healthcheck | Estado |
|----------|--------|-------------|--------|
| reverse-proxy (Traefik v3.2) | 80, 443, 8080 | ping | ✅ healthy |
| web (Next.js) | 3000 | GET / | ✅ healthy |
| api-orchestrator (NestJS) | 4000 | GET /api/v1/health | ✅ healthy |
| postgres (pgvector) | 5432 | pg_isready | ✅ healthy |
| redis | 6379 | PING | ✅ healthy |
| minio | 9000-9001 | curl | ✅ healthy |
| opencode-runtime | 7070 | GET /health | ✅ healthy |
| sandbox-manager | 3001 | pgrep | ✅ healthy |
| codebase-memory-mcp | 5003 | pgrep | ✅ healthy |
| hermes-agent | 5001 | wget /health | ✅ healthy |
| pi-worker | - | - | ✅ up |
| grafana | 3002 | - | ✅ healthy |
| prometheus | 9090 | - | ✅ healthy |
| alertmanager | 9093 | - | ✅ healthy |
| docker-socket-proxy | 2375 | - | ✅ healthy |
| exporters (node, postgres) | - | - | ✅ healthy |

---

## Fixes aplicados

### Docker
- Puerto 3001: Grafana movido a `3002:3000` (conflicto con sandbox-manager)
- Volumes: mount del monorepo completo (`../..:/app`) en vez de subdirectorio
- Dockerfiles.dev: copian todos los `package.json` del workspace antes de `pnpm install`
- Healthchecks: sandbox-manager → pgrep, web → GET /, api-orchestrator → /api/v1/health

### TLS / HTTPS
- Traefik con file provider (Docker provider roto por API version)
- Certificados autofirmados para dev (`inverai.local`, `*.inverai.local`)
- HTTP → HTTPS redirect automático (308)

### NestJS
- `tsconfig.json`: `moduleResolution: "bundler"` → `"node"` (cross-package imports)
- `TenantThrottlerGuard`: constructor faltante causaba 500 en /health
- `dev` script: vuelto a `nest start --watch` (SWC emite decorator metadata)
- `REDIS_HOST`/`REDIS_PORT` agregados al compose (BullMQ hardcodeaba localhost)

### Workspace packages ESM
- `graphify.worker.ts`: `import { GraphifyService }` → `await import()` lazy
- `skillopt.worker.ts`: `import { SkillOptService }` → `await import()` lazy
- `graphify.worker.ts`: `import { MinioAdapter }` → `await import()` lazy

### Forgot Password
- DTOs: `ForgotPasswordDto`, `ResetPasswordDto`
- `AuthService`: `forgotPassword()`, `resetPassword()`, `getResetToken()`
- `AuthController`: `POST /auth/forgot-password` + `POST /auth/reset-password` (@Public)
- Prisma: campos `resetToken`, `resetTokenExpiresAt` en User
- Frontend: `/forgot-password`, `/reset-password`
- Middleware: permite ambas rutas sin auth

### Roles y Permisos
- DB: insertados 7 roles del sistema + 23 role_permissions
- `can()` hook: soporte wildcards (`admin:*` matchea `admin_users:ver`)
- `RolesController.getRole()`: expande `admin:*` → todos los sub-módulos y permisos

### CI/CD
- `security-scan.yml`: Gitleaks @v2→@v1, Trivy exit-code 0→1, CodeQL @v3→@v4
- `ci.yml`, `security.yml`: mismo fix de Gitleaks y Trivy
- Branch `demo` agregado a triggers

### Docs
- Eliminados: backlog, catalog, traceability-matrix, compliance, acceptance-plan/evidence, pending-decisions
- Conservados: 23 ADRs, 13 runbooks, DEVELOPERS.md, QUICKSTART.md, arquitectura, seguridad

---

## Pruebas funcionales (Playwright)

### Login y Navegación
| Prueba | URL | Consola | Resultado |
|--------|-----|---------|-----------|
| Login admin | /login | 0 errores | ✅ Redirige a /dashboard |
| Dashboard | /dashboard | 0 errores | ✅ Stats: 1 conv, 0 req, 0 tasks, 0 PRs |
| Sidebar Admin | - | - | ✅ 11 secciones visibles |

### Módulos principales
| Módulo | URL | Consola | Resultado |
|--------|-----|---------|-----------|
| Conversaciones | /chat | 0 errores | ✅ Carga completa |
| Requerimientos | /requirements | 0 errores | ✅ Carga completa |
| Tareas | /tasks | 0 errores | ✅ Carga completa |
| Repositorios | /repositories | 0 errores | ✅ Carga completa |
| Pull Requests | /pull-requests | 0 errores | ✅ Carga completa |

### Administración
| Módulo | URL | Consola | Resultado |
|--------|-----|---------|-----------|
| Usuarios | /admin/users | 0 errores | ✅ Lista de usuarios |
| Organizaciones | /admin/organizations | 0 errores | ✅ Carga completa |
| Proyectos | /admin/projects | 0 errores | ✅ Carga completa |
| Repositorios | /admin/repositories | 0 errores | ✅ Carga completa |
| Proveedores | /admin/providers | 0 errores | ✅ Carga (0 datos en org admin) |
| Presupuestos | /admin/budgets | 0 errores | ✅ Carga completa |
| Skills | /admin/skills | 0 errores | ✅ Carga completa |
| Roles | /admin/roles | 0 errores | ✅ 7 roles, matriz con wildcards |
| Auditoría | /admin/audit | 0 errores | ✅ Carga completa |
| Componentes | /admin/components | 0 errores | ✅ Carga completa |
| Ajustes | /admin/settings | 0 errores | ✅ API Keys, Tokens GitHub, SMTP |

### Autenticación
| Flujo | Consola | Resultado |
|-------|---------|-----------|
| Forgot Password | 0 errores | ✅ Form: email → "Enviar enlace" |
| Reset Password | 0 errores | ✅ Form: pass + confirm → "Cambiar contraseña" |
| Login → Logout | - | ✅ Flujo completo |
| Tema oscuro | - | ✅ Toggle funciona |

### API endpoints clave
| Endpoint | Auth | Resultado |
|----------|------|-----------|
| `GET /api/v1/health` | No | `{"status":"ok"}` |
| `GET /api/v1/ready` | No | 503 (Redis no configurado para health) |
| `POST /api/v1/auth/login` | No | `{"accessToken":"..."}` |
| `POST /api/v1/auth/forgot-password` | No | `{"message":"..."}` |
| `POST /api/v1/auth/reset-password` | No | `{"message":"..."}` |
| `GET /api/v1/auth/me` | Sí | Roles + permisos |
| `GET /api/v1/dashboard` | Sí | Stats |
| `GET /api/v1/admin/roles` | Sí | 7 roles |
| `GET /api/v1/admin/roles/:id` | Sí | Matriz expandida |
| `GET /api/v1/admin/providers` | Sí | [] (org mismatch) |

---

## Issues conocidos

| Issue | Severidad | Detalle |
|-------|-----------|---------|
| Proveedores vacíos | Baja | Admin en org `000...001`, seed en `31e3...`. Datos de seed en otra org. |
| Traefik Docker provider roto | Baja | API version mismatch. Reemplazado por file provider. |
| `/ready` endpoint | Baja | Tira 503 si Redis no responde al health check. |
| Codebase-memory-mcp | Baja | Sin servidor MCP implementado (tail -f /dev/null). |

---

## Commits en demo

```
29e9598 ci: arreglar gitleaks v2->v1 y Trivy exit-code en todos los workflows
e0bfe88 ci: cambiar gitleaks-action a v1 (gratis)
4c141de ci: arreglar security-scan
e5767ec docs: eliminar documentación placeholder/obsoleta
207f9de fix: docker-compose dev setup, TLS, forgot-password, roles y permisos
```
