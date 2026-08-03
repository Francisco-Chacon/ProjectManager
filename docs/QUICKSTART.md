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

## 2. Iniciar la plataforma

```bash
docker compose -f infra/docker/docker-compose.yml up -d
```

Esto levanta 18 servicios en 5 redes aisladas: API, frontend, base de datos, Redis, MinIO, agentes, sandbox, monitoreo.

## 3. Ejecutar migraciones

```bash
docker exec inverai-postgres psql -U inverai -d inverai \
  -f infra/database/prisma/migrations/017_source_target_branch.sql

docker exec inverai-postgres psql -U inverai -d inverai \
  -f infra/database/prisma/migrations/018_add_memberships_and_environments.sql
```

## 4. Sembrar datos iniciales

```bash
cd infra/database && npx prisma db seed
```

## 5. Verificar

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
| Admin / Root | admin@inverai.local | cualquier password |
| Desarrollador | dev@inverai.local | cualquier password |
| Revisor | revisor@inverai.local | cualquier password |
| Analista | analista@inverai.local | cualquier password |
| Cliente | cliente@inverai.local | cualquier password |

## Configurar IA

1. Login como admin
2. Ir a **Administración → Ajustes → API Keys**
3. Agregar proveedor **OpenRouter** con tu API key
4. Ir a **Chat** → seleccionar modelo → enviar mensaje

## Detener

```bash
docker compose -f infra/docker/docker-compose.yml down
```

## Solución de problemas

| Problema | Solución |
|----------|----------|
| Contenedores no arrancan | `docker compose -f infra/docker/docker-compose.yml down -v && docker compose -f infra/docker/docker-compose.yml up -d` |
| API no responde | `docker logs inverai-api-orchestrator --tail 30` |
| "API key not configured" | Ir a Ajustes → API Keys y configurar OpenRouter |
| Jaeger no arranca | `docker compose -f infra/docker/docker-compose.yml up -d jaeger` |
| Error de login | Limpiar cookies del navegador y recargar |

---

Para documentación técnica detallada, ver [DEVELOPERS.md](./DEVELOPERS.md).
