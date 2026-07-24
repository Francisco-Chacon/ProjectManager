# InverAI Platform — Guía de Inicio Rápido

## Requisitos previos

- **Node.js** >= 20.0.0
- **pnpm** >= 9.0.0
- **Docker** y **Docker Compose**
- **screen** (para servicios en background): `sudo apt install -y screen`
- Git

## 1. Clonar e instalar dependencias

```bash
cd /home/invering03/Documentos/InverAI
pnpm install
```

## 2. Iniciar la base de datos

```bash
echo "invering" | sudo -S docker run -d --name inverai-postgres --network host \
  -e POSTGRES_USER=inverai -e POSTGRES_PASSWORD=inverai_dev -e POSTGRES_DB=inverai \
  pgvector/pgvector:pg16

echo "invering" | sudo -S docker run -d --name inverai-redis --network host \
  redis:7.4-alpine redis-server --appendonly yes

echo "invering" | sudo -S docker run -d --name inverai-minio --network host \
  -e MINIO_ROOT_USER=minioadmin -e MINIO_ROOT_PASSWORD=minioadmin \
  minio/minio:RELEASE.2024-12-18T13-15-44Z server /data --console-address ":9001"
```

## 3. Crear la base de datos y datos iniciales

```bash
cd infra/database
export DATABASE_URL="postgresql://inverai:inverai_dev@localhost:5432/inverai"
npx prisma db push --accept-data-loss
```

Luego siembra los datos:

```bash
npx tsx -e "
const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();
async function s() {
  const org = await p.organization.create({ data: { name: 'Inversiones de Ingeniería', slug: 'inverai', plan: 'free' } });
  await p.user.createMany({ data: [
    { organizationId: org.id, email: 'admin@inverai.local', name: 'Admin', roles: ['Root','Administrador'] },
    { organizationId: org.id, email: 'dev@inverai.local', name: 'Dev', roles: ['Desarrollador'] },
    { organizationId: org.id, email: 'revisor@inverai.local', name: 'Revisor', roles: ['Revisor'] },
    { organizationId: org.id, email: 'analista@inverai.local', name: 'Analista', roles: ['Analista'] },
    { organizationId: org.id, email: 'cliente@inverai.local', name: 'Cliente', roles: ['Cliente'] },
  ]});
  await p.project.create({ data: { organizationId: org.id, name: 'Piloto', slug: 'piloto' } });
  console.log('✅ Seed completo');
}
s().finally(() => p.\$disconnect());
"
```

## 4. Compilar la API

```bash
cd ../../apps/api-orchestrator
pnpm build
```

## 5. Iniciar la API (persistente con screen)

```bash
screen -S inverai-api
DATABASE_URL="postgresql://inverai:inverai_dev@localhost:5432/inverai" node dist/main.js
# Ctrl+A, luego D para salir de screen
```

Verificar:

```bash
curl http://localhost:4000/api/v1/health
# Respuesta: {"status":"ok","timestamp":"...","uptime":...,"version":"0.0.1"}
```

## 6. Iniciar el Frontend

```bash
cd ../../apps/web
pnpm dev
```

Abrir en el navegador: **http://localhost:3000**

## 7. Login

| Usuario | Email | Password |
|---|---|---|
| Root / Admin | admin@inverai.local | cualquier password |
| Desarrollador | dev@inverai.local | cualquier password |
| Revisor | revisor@inverai.local | cualquier password |
| Analista | analista@inverai.local | cualquier password |
| Cliente | cliente@inverai.local | cualquier password |

## 8. Configurar OpenRouter (para IA)

1. Iniciar sesión como admin
2. Ir a **Administración → Ajustes → API Keys**
3. Agregar proveedor **OpenRouter** con tu API key
4. Ir a **Chat** → seleccionar modelo → enviar mensaje

## Script de arranque rápido

Crear `~/start-inverai.sh`:

```bash
#!/bin/bash
echo "invering" | sudo -S docker start inverai-postgres inverai-redis inverai-minio 2>/dev/null || true
cd /home/invering03/Documentos/InverAI/apps/api-orchestrator
kill $(lsof -t -i:4000) 2>/dev/null
sleep 1
export DATABASE_URL="postgresql://inverai:inverai_dev@localhost:5432/inverai"
nohup node dist/main.js > /tmp/inverai-api.log 2>&1 &
disown
sleep 3
curl -s http://localhost:4000/api/v1/health
echo ""
echo "API: http://localhost:4000"
echo "Frontend: http://localhost:3000"
```

```bash
chmod +x ~/start-inverai.sh
# Usar: ~/start-inverai.sh
```

## Solución de problemas

| Problema | Solución |
|---|---|
| API no responde | `kill $(lsof -t -i:4000)` y volver a paso 5 |
| Frontend error 500 | Reiniciar `pnpm dev` (Ctrl+C y volver a arrancar) |
| Docker no arranca | `echo "invering" \| sudo -S docker start inverai-postgres` |
| "API key not configured" | Ir a Ajustes → API Keys y configurar OpenRouter |
| Error de login | Limpiar cookies del navegador y recargar |

---

## Opción Docker Compose (completa, experimental)

El proyecto incluye un `docker-compose.yml` con 12 servicios separados en 5 redes aisladas. 
**Actualmente en desarrollo** — se usa `docker run --network host` como alternativa.

### Servicios definidos

| Servicio | Red | Puerto | Imagen |
|---|---|---|---|
| reverse-proxy | exposicion | 80, 443 | traefik:v3.2.0 |
| web | exposicion | 3000 | inverai/web:dev |
| api-orchestrator | aplicacion + datos + conocimiento | — | inverai/api-orchestrator:dev |
| hermes-agent | aplicacion + ejecucion + conocimiento | 8080 | inverai/hermes-agent:dev |
| pi-worker | ejecucion | 9090 | inverai/pi-worker:dev |
| codebase-memory-mcp | conocimiento | — | inverai/codebase-memory-mcp:dev |
| graphify-job | ejecucion + conocimiento + datos | — | inverai/graphify-job:dev (batch) |
| skillopt-job | ejecucion | — | inverai/skillopt-job:dev (batch) |
| postgres-pgvector | datos | 5432 | pgvector/pgvector:pg16 |
| redis | datos | 6379 | redis:7.4-alpine |
| object-storage (MinIO) | datos | 9000, 9001 | minio/minio:RELEASE.2024-12-18T13-15-44Z |
| sandbox-manager | ejecucion | — | inverai/sandbox-manager:dev |

### Redes Docker

| Red | Tipo | Servicios | Acceso externo |
|---|---|---|---|
| **exposicion** | Pública | reverse-proxy, web | ✅ Sí |
| **aplicacion** | Interna | api-orchestrator, hermes-agent | ❌ No |
| **ejecucion** | Internal | pi-worker, sandbox, graphify, skillopt | ❌ No |
| **conocimiento** | Internal | codebase-memory-mcp, RAG | ❌ No |
| **datos** | Internal | PostgreSQL, Redis, MinIO | ❌ No |

### Por qué no se usa actualmente

1. Las redes con `driver_opts` (bridge names) fallan en algunos kernels Linux
2. Faltan `Dockerfile.dev` para algunos servicios (hermes-agent, pi-worker)
3. Los puertos de PostgreSQL/Redis/MinIO no se exponen al host correctamente en el compose actual

### Cómo arreglarlo (pendiente)

```bash
# 1. Quitar driver_opts de las redes en docker-compose.yml
# 2. Crear Dockerfile.dev para servicios faltantes
# 3. Agregar ports explícitos en el compose para dev
# 4. Construir y levantar
cd infra/docker
docker compose build
docker compose up -d
```

### Workaround actual (funcional)

Usar `docker run --network host` para PostgreSQL, Redis y MinIO, y correr API y Web directamente con Node.js (ver sección 2 y 5-6 de esta guía).

### Plan para dockerización completa (TODO)

Para que `docker compose up -d` levante todo el sistema, estos son los cambios necesarios:

#### 1. Arreglar redes Docker

**Archivo:** `infra/docker/docker-compose.yml`

En cada definición de red, eliminar o comentar `driver_opts`:

```yaml
# Antes:
  datos:
    driver: bridge
    internal: true
    driver_opts:
      com.docker.network.bridge.name: br-inverai-datos

# Después:
  datos:
    driver: bridge
    internal: true
```

#### 2. Crear Dockerfiles faltantes

Crear estos archivos:

**`apps/api-orchestrator/Dockerfile.dev`**:
```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN npm install -g pnpm && pnpm install
COPY . .
EXPOSE 4000
CMD ["pnpm", "dev"]
```

**`apps/web/Dockerfile.dev`**:
```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN npm install -g pnpm && pnpm install
COPY . .
EXPOSE 3000
CMD ["pnpm", "dev"]
```

**`services/hermes-agent/Dockerfile.dev`**:
```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package.json ./
RUN npm install
COPY . .
EXPOSE 8080
USER 1000:1000
CMD ["node", "dist/index.js"]
```

**`services/pi-worker/Dockerfile.dev`**:
```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package.json ./
RUN npm install
COPY . .
EXPOSE 9090
USER 1000:1000
CMD ["node", "dist/index.js"]
```

**`services/sandbox-manager/Dockerfile.dev`**:
```dockerfile
FROM node:20-alpine
WORKDIR /app
RUN npm install -g pnpm
COPY package.json pnpm-lock.yaml ./
RUN pnpm install
COPY . .
EXPOSE 3001
CMD ["pnpm", "start"]
```

#### 3. Exponer puertos para desarrollo

En el compose principal, asegurar que estos servicios tengan `ports:`:

```yaml
  postgres:
    ports:
      - "5432:5432"

  redis:
    ports:
      - "6379:6379"

  minio:
    ports:
      - "9000:9000"
      - "9001:9001"
```

#### 4. Agregar health checks faltantes

Asegurar que cada servicio tenga `healthcheck:` con `test`, `interval`, `timeout`, `retries`.

#### 5. Construir y levantar

```bash
cd infra/docker

# Crear archivo .env con variables
cat > .env << 'EOF'
POSTGRES_USER=inverai
POSTGRES_PASSWORD=inverai_dev
POSTGRES_DB=inverai
MINIO_ROOT_USER=minioadmin
MINIO_ROOT_PASSWORD=minioadmin
DATABASE_URL=postgresql://inverai:inverai_dev@postgres:5432/inverai
REDIS_URL=redis://redis:6379
NODE_ENV=development
EOF

# Construir imágenes
docker compose build

# Levantar todo
docker compose up -d

# Ver logs
docker compose logs -f api-orchestrator
```

#### 6. Post-instalación

Una vez los contenedores corriendo:

```bash
# Ejecutar migraciones dentro del contenedor
docker compose exec api-orchestrator sh -c "cd /app/infra/database && npx prisma db push"

# Sembrar datos
docker compose exec api-orchestrator node infra/database/prisma/seed.js

# Verificar
curl http://localhost:4000/api/v1/health
```

---

### Workaround actual (funcional YA)

Mientras lo anterior no esté implementado, se usa este método probado y funcional:

```bash
# 1. Docker para servicios de datos
echo "invering" | sudo -S docker run -d --name inverai-postgres --network host \
  -e POSTGRES_USER=inverai -e POSTGRES_PASSWORD=inverai_dev -e POSTGRES_DB=inverai \
  pgvector/pgvector:pg16

echo "invering" | sudo -S docker run -d --name inverai-redis --network host \
  redis:7.4-alpine redis-server --appendonly yes

echo "invering" | sudo -S docker run -d --name inverai-minio --network host \
  -e MINIO_ROOT_USER=minioadmin -e MINIO_ROOT_PASSWORD=minioadmin \
  minio/minio:RELEASE.2024-12-18T13-15-44Z server /data --console-address ":9001"

# 2. API directamente
cd apps/api-orchestrator
DATABASE_URL="postgresql://inverai:inverai_dev@localhost:5432/inverai" node dist/main.js

# 3. Frontend directamente
cd apps/web
pnpm dev
```

> **Nota:** Si al cerrar sesión la API se detiene, usar `screen`:
> ```bash
> screen -S inverai-api
> DATABASE_URL="postgresql://inverai:inverai_dev@localhost:5432/inverai" node dist/main.js
> # Ctrl+A, D para salir
> ```
