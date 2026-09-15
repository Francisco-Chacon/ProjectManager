# InverAI Platform — Guía de Inicio Rápido

## Requisitos previos

- **Node.js** >= 20.0.0
- **pnpm** >= 9.0.0
- **Docker** y **Docker Compose** >= 2.0
- Git

## 1. Clonar e instalar dependencias

```bash
git clone <repo-url> && cd InverAI
pnpm install
```

## 2. Iniciar la plataforma (desarrollo)

```bash
docker compose up -d
```

> Desde la raíz del repo, `docker compose` incluye automáticamente
> `infra/docker/docker-compose.yml` (vía el archivo raíz `docker-compose.yml`).
> También funciona el comando explícito equivalente:
> `docker compose -f infra/docker/docker-compose.yml up -d`.

Esto levanta los servicios en 5 redes aisladas (API, frontend, base de datos,
Redis, MinIO, agentes, sandbox, monitoreo) **y aplica automáticamente**:

1. **Migración de la base** (`api-migrate`): habilita la extensión `pgvector`
   y sincroniza el schema de Prisma (idempotente).
2. **Seed de datos demo** (`api-seed`): crea usuarios, roles, proyectos y
   configuración de ejemplo (idempotente, usa `upsert`).
3. **Bucket de MinIO** (`minio-init`): crea y deja privado el bucket inicial.

No se requieren pasos manuales adicionales para tener la plataforma operativa.

## 3. Iniciar la plataforma (producción)

```bash
# 1) Construir las imágenes de producción
docker compose -f infra/docker/docker-compose.prod.yml build

# 2) Aplicar migraciones (explícito, no automático en prod)
docker compose -f infra/docker/docker-compose.prod.yml run --rm api-migrate

# 3) Levantar
docker compose -f infra/docker/docker-compose.prod.yml up -d
```

> El compose de producción (`docker-compose.prod.yml`) es standalone: usa
> imágenes compiladas `:latest`, no hace build en `up`, y **no** corre
> migraciones/seed automáticos (se aplican explícitamente o en CI/CD).

## 4. Verificar

```bash
curl http://localhost:4000/api/v1/health
# → {"status":"ok","timestamp":"...","uptime":...}

# Frontend: http://localhost:3000
# Jaeger UI: http://localhost:16686
# Grafana: http://localhost:3001 (admin/admin)
# MinIO Console: http://localhost:9001 (minioadmin/minioadmin)
```

## Login

| Rol | Email | Password |
|-----|-------|----------|
| Admin / Root | admin@inverai.local | inverai-dev |
| Desarrollador | dev@inverai.local | inverai-dev |
| Revisor | revisor@inverai.local | inverai-dev |
| Analista | analista@inverai.local | inverai-dev |
| Cliente | cliente@inverai.local | inverai-dev |

## Configurar IA

1. Login como admin
2. Ir a **Administración → Ajustes → API Keys**
3. Agregar proveedor **OpenRouter** con tu API key
4. Ir a **Chat** → seleccionar modelo → enviar mensaje

## Detener

```bash
docker compose down
```

## Solución de problemas

| Problema | Solución |
|----------|----------|
| Contenedores no arrancan | `docker compose down -v && docker compose up -d` |
| API no responde | `docker logs inverai-api-orchestrator --tail 30` |
| "API key not configured" | Ir a Ajustes → API Keys y configurar OpenRouter |
| Jaeger no arranca | `docker compose up -d jaeger` |
| Error de login | Limpiar cookies del navegador y recargar |

---

Para documentación técnica detallada, ver [DEVELOPERS.md](./DEVELOPERS.md).
