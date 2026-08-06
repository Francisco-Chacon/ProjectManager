# InverAI Platform

Plataforma interna de desarrollo asistido por inteligencia artificial para Inversiones de Ingeniería S.A. de C.V.

## 📚 Documentación

| Documento | Descripción |
|---|---|
| [**Guía de Inicio Rápido**](docs/QUICKSTART.md) | Cómo instalar y arrancar el sistema paso a paso |
| [**Guía de Desarrollo**](docs/DEVELOPERS.md) | Arquitectura, estructura, cómo agregar módulos |
| [**Catálogo de Requerimientos**](docs/requirements/catalog.md) | 27 RF + 17 RNF con criterios de aceptación |
| [**Matriz de Trazabilidad**](docs/requirements/traceability-matrix.md) | RF/RNF → Épicas → Historias → Componentes |
| [**Matriz de Permisos**](docs/security/permissions-matrix.md) | 6 roles × 10 dimensiones de permisos |
| [**Modelo de Amenazas**](docs/security/threat-model.md) | Análisis STRIDE (63 amenazas) |
| [**Decisiones Pendientes**](docs/decisions/pending-decisions.md) | 15 decisiones por aprobar |
| [**ADRs**](docs/decisions/adr/) | 9 Architecture Decision Records |
| [**Backlog**](docs/backlog/epics-and-stories.md) | 10 épicas, 49 historias |
| [**Plan de Aceptación**](docs/testing/acceptance-plan.md) | Estrategia de pruebas |
| [**Runbooks**](docs/operations/runbooks/) | 13 guías operativas |
| [**Informe de Cumplimiento**](docs/compliance/final-report.md) | Auditoría final completa |

## 🚀 Inicio rápido

```bash
# Instalar dependencias
pnpm install
```

**Opción A — Servicios individuales (`docker run`):**

```bash
# Arrancar servicios (PostgreSQL, Redis, MinIO)
echo "invering" | sudo -S docker run -d --name inverai-postgres --network host \
  -e POSTGRES_USER=inverai -e POSTGRES_PASSWORD=inverai_dev -e POSTGRES_DB=inverai \
  pgvector/pgvector:pg16
echo "invering" | sudo -S docker run -d --name inverai-redis --network host redis:7.4-alpine redis-server --appendonly yes
echo "invering" | sudo -S docker run -d --name inverai-minio --network host \
  -e MINIO_ROOT_USER=minioadmin -e MINIO_ROOT_PASSWORD=minioadmin \
  minio/minio:RELEASE.2024-12-18T13-15-44Z server /data --console-address ":9001"

# Habilitar extensión pgvector (requerido antes del db push)
docker exec inverai-postgres psql -U inverai -d inverai -c "CREATE EXTENSION IF NOT EXISTS vector;"

# Sincronizar base de datos
cd infra/database && DATABASE_URL="postgresql://inverai:inverai_dev@localhost:5432/inverai" npx prisma db push

# Compilar API
cd ../../apps/api-orchestrator && pnpm build

# Arrancar API
DATABASE_URL="postgresql://inverai:inverai_dev@localhost:5432/inverai" node dist/main.js

# Arrancar Frontend (otra terminal)
cd ../../apps/web && pnpm dev
```

**Opción B — Docker Compose (levanta todo junto):**

```bash
# Desde infra/docker/ — NO funciona desde la raíz
cd infra/docker && docker compose up -d

# Habilitar extensión pgvector
docker exec inverai-postgres psql -U inverai -d inverai -c "CREATE EXTENSION IF NOT EXISTS vector;"

# Sincronizar base de datos
cd ../../infra/database && DATABASE_URL="postgresql://inverai:inverai_dev@localhost:5432/inverai" npx prisma db push
```

Abrir: **http://localhost:3000**  
Login: `admin@inverai.local` / cualquier password  
Swagger API: **http://localhost:4000/api/v1/docs**

## Stack

| Capa | Tecnología |
|---|---|
| Frontend | Next.js 15 (App Router) + React 19 + Tailwind + shadcn/ui |
| Backend | NestJS + TypeScript (REST + Swagger) |
| Base de datos | PostgreSQL + pgvector + Prisma |
| Caché/Colas | Redis |
| Almacenamiento | MinIO (S3-compatible) |
| IA | OpenRouter (gateway multi-modelo) |
| Infraestructura | Docker Compose (5 redes aisladas) |
| CI/CD | GitHub Actions (Semgrep, Gitleaks, Trivy) |

## Usuarios de prueba

| Rol | Email |
|---|---|
| Root / Admin | admin@inverai.local |
| Desarrollador | dev@inverai.local |
| Revisor | revisor@inverai.local |
| Analista | analista@inverai.local |
| Cliente | cliente@inverai.local |

## Licencia

Propietario — Inversiones de Ingeniería S.A. de C.V.
