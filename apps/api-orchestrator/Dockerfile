# syntax=docker/dockerfile:1.7
# =============================================================================
# InverAI — apps/api-orchestrator (NestJS Backend) — PRODUCTION IMAGE
# =============================================================================
# Multi-stage build que compila la API y todos los paquetes workspace de los
# que depende en tiempo de ejecucion, dejando una imagen final minima con
# usuario no-root y healthcheck.
#
# Build context: raiz del monorepo.
# Ejemplo:
#   docker build -f apps/api-orchestrator/Dockerfile \
#     -t inverai/api-orchestrator:0.0.1 .
# =============================================================================

ARG NODE_VERSION=20-alpine
ARG PNPM_VERSION=9

# ---------- 1. deps (cache de dependencias) ----------
FROM node:${NODE_VERSION} AS deps
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@${PNPM_VERSION} --activate

# Solo package.json para cachear la instalacion de dependencias.
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json tsconfig.base.json ./

# App objetivo
COPY apps/api-orchestrator/package.json apps/api-orchestrator/tsconfig.json apps/api-orchestrator/tsconfig.build.json apps/api-orchestrator/nest-cli.json apps/api-orchestrator/.swcrc ./apps/api-orchestrator/

# Paquetes workspace (todos, para que pnpm pueda resolver workspace:*)
COPY packages/agent-runtime-adapters/package.json ./packages/agent-runtime-adapters/
COPY packages/authorization/package.json ./packages/authorization/
COPY packages/contracts/package.json ./packages/contracts/
COPY packages/domain/package.json ./packages/domain/
COPY packages/forgejo-adapter/package.json ./packages/forgejo-adapter/
COPY packages/github-adapter/package.json ./packages/github-adapter/
COPY packages/observability/package.json ./packages/observability/
COPY packages/provider-adapters/package.json ./packages/provider-adapters/
COPY packages/secret-manager-adapters/package.json ./packages/secret-manager-adapters/
COPY packages/storage-adapters/package.json ./packages/storage-adapters/

# Jobs (no requeridos para el build del api, pero su presencia evita
# re-instalaciones si luego se construyen imagenes en paralelo).
COPY jobs/graphify-job/package.json ./jobs/graphify-job/
COPY jobs/skillopt-job/package.json ./jobs/skillopt-job/

# Database (Prisma)
COPY infra/database/package.json ./infra/database/

RUN pnpm install --frozen-lockfile

# ---------- 2. builder (compila api + paquetes workspace) ----------
FROM node:${NODE_VERSION} AS builder
WORKDIR /app
ENV NODE_ENV=production
RUN corepack enable && corepack prepare pnpm@${PNPM_VERSION} --activate

COPY --from=deps /app/node_modules /app/node_modules
COPY --from=deps /app/apps/api-orchestrator/node_modules /app/apps/api-orchestrator/node_modules
COPY . .

# Generar Prisma Client (necesario para el bundle de runtime)
RUN npx prisma generate --schema=infra/database/prisma/schema.prisma

# Compilar en orden: deps -> app
RUN pnpm --filter @inverai/contracts build && \
    pnpm --filter @inverai/domain build && \
    pnpm --filter @inverai/authorization build && \
    pnpm --filter @inverai/observability build && \
    pnpm --filter @inverai/provider-adapters build && \
    pnpm --filter @inverai/github-adapter build && \
    pnpm --filter @inverai/forgejo-adapter build && \
    pnpm --filter @inverai/agent-runtime-adapters build && \
    pnpm --filter @inverai/storage-adapters build && \
    pnpm --filter @inverai/api-orchestrator build

# ---------- 3. runner (imagen final, non-root) ----------
FROM node:${NODE_VERSION} AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=4000

RUN corepack disable && \
    addgroup -S inverai && adduser -S inverai -G inverai && \
    apk add --no-cache git ca-certificates wget tini

# node_modules completo (incluye workspace symlinks hacia /app/packages)
COPY --from=builder --chown=inverai:inverai /app/node_modules /app/node_modules

# Paquetes workspace compilados (con sus dist/)
COPY --from=builder --chown=inverai:inverai /app/packages /app/packages

# App compilada
COPY --from=builder --chown=inverai:inverai /app/apps/api-orchestrator/dist /app/apps/api-orchestrator/dist
COPY --from=builder --chown=inverai:inverai /app/apps/api-orchestrator/package.json /app/apps/api-orchestrator/package.json

# Prisma schema + cliente generado
COPY --from=builder --chown=inverai:inverai /app/infra/database/prisma /app/infra/database/prisma

# Re-generar cliente Prisma en el runner por si la imagen base difiere
RUN npx prisma generate --schema=infra/database/prisma/schema.prisma

USER inverai
EXPOSE 4000

HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:4000/api/v1/health || exit 1

# tini -> PID 1 correcto, reenvia SIGTERM al handler de NestJS
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "apps/api-orchestrator/dist/main.js"]
