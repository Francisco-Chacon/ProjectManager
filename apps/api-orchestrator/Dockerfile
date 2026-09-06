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
#
# NOTAS DE COMPATIBILIDAD
#  - Prisma se ejecuta con `pnpm --filter @inverai/database exec prisma ...`
#    para usar la version 6.2.1 fijada por el repo. NUNCA `npx prisma ...`
#    porque descarga Prisma 7.x (incompatible con el schema actual: P1012).
#  - Stage unico (no se separan deps/builder) para evitar el problema de
#    junctions de Windows al cruzar entre stages via COPY --from=.
#  - El orden de COPY respeta el cache de Docker:
#      1) package.json + lockfile     -> se cachea salvo cambios en deps
#      2) pnpm install                -> costoso, se reutiliza si deps no cambian
#      3) COPY . .                    -> resto del codigo fuente (rapido)
#      4) prisma generate             -> solo se invalida si cambia el schema
# =============================================================================

ARG NODE_VERSION=22-alpine
ARG PNPM_VERSION=9

# ---------- 1. builder (instala deps + compila) ----------
FROM node:${NODE_VERSION} AS builder
WORKDIR /app
ENV CI=true

# Instalar corepack y pnpm con la version fijada por el repo.
RUN corepack enable && corepack prepare pnpm@${PNPM_VERSION} --activate

# (1) Copiar SOLO package.json + lockfile + configs para cachear la instalacion.
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json tsconfig.base.json ./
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

# Database (Prisma) - aqui esta `prisma@6.2.1` como devDep
COPY infra/database/package.json ./infra/database/

# (2) Instalar dependencias del workspace (incluyendo devDeps porque `prisma`
# es devDep de @inverai/database y se necesita para `prisma generate`).
# --network-concurrency=4 y --child-concurrency=2 evitan EAGAIN bajo carga.
RUN pnpm install --frozen-lockfile --prod=false \
    --network-concurrency=4 --child-concurrency=2

# (3) Copiar el resto del codigo fuente (.dockerignore excluye node_modules,
# por lo que los symlinks de pnpm no se ven afectados).
COPY . .

# (4) Generar Prisma Client usando la version 6.2.1 fijada por el repo.
# Encuentra schema.prisma en el source tree copiado en (3).
RUN pnpm --filter @inverai/database exec prisma generate --schema=prisma/schema.prisma

# Compilar en orden topologico: workspace packages -> app
RUN pnpm --filter @inverai/contracts build && \
    pnpm --filter @inverai/domain build && \
    pnpm --filter @inverai/authorization build && \
    pnpm --filter @inverai/observability build && \
    pnpm --filter @inverai/provider-adapters build && \
    pnpm --filter @inverai/github-adapter build && \
    pnpm --filter @inverai/forgejo-adapter build && \
    pnpm --filter @inverai/agent-runtime-adapters build && \
    pnpm --filter @inverai/graphify-job build && \
    pnpm --filter @inverai/storage-adapters build && \
    pnpm --filter @inverai/skillopt-job build && \
    pnpm --filter @inverai/api-orchestrator build

# Limpiar caches y archivos no necesarios para runtime (reduce tamano de imagen).
RUN pnpm store prune && \
    rm -rf /app/packages/*/.git /app/packages/*/src /app/apps/*/src /app/jobs/*/src /tmp/*

# ---------- 2. runner (imagen final, non-root) ----------
FROM node:${NODE_VERSION} AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=4000

RUN corepack enable && corepack prepare pnpm@${PNPM_VERSION} --activate && \
    addgroup -S inverai && adduser -S inverai -G inverai && \
    apk add --no-cache git ca-certificates wget tini openssl

# Copiar manifiestos para instalar solo dependencias de produccion.
COPY --from=builder /app/pnpm-lock.yaml /app/pnpm-workspace.yaml /app/package.json ./
COPY --from=builder /app/apps/api-orchestrator/package.json ./apps/api-orchestrator/
COPY --from=builder /app/packages/agent-runtime-adapters/package.json ./packages/agent-runtime-adapters/
COPY --from=builder /app/packages/authorization/package.json ./packages/authorization/
COPY --from=builder /app/packages/contracts/package.json ./packages/contracts/
COPY --from=builder /app/packages/domain/package.json ./packages/domain/
COPY --from=builder /app/packages/forgejo-adapter/package.json ./packages/forgejo-adapter/
COPY --from=builder /app/packages/github-adapter/package.json ./packages/github-adapter/
COPY --from=builder /app/packages/observability/package.json ./packages/observability/
COPY --from=builder /app/packages/provider-adapters/package.json ./packages/provider-adapters/
COPY --from=builder /app/packages/secret-manager-adapters/package.json ./packages/secret-manager-adapters/
COPY --from=builder /app/packages/storage-adapters/package.json ./packages/storage-adapters/
COPY --from=builder /app/jobs/graphify-job/package.json ./jobs/graphify-job/
COPY --from=builder /app/jobs/skillopt-job/package.json ./jobs/skillopt-job/
COPY --from=builder /app/infra/database/package.json ./infra/database/

# Instalar solo dependencias de produccion (sin devDeps).
RUN pnpm install --frozen-lockfile --prod     --network-concurrency=4 --child-concurrency=2

# Copiar codigo compilado y schemas.
COPY --from=builder --chown=inverai:inverai /app/apps/api-orchestrator/dist ./apps/api-orchestrator/dist
COPY --from=builder --chown=inverai:inverai /app/packages ./packages
COPY --from=builder --chown=inverai:inverai /app/jobs ./jobs
COPY --from=builder --chown=inverai:inverai /app/infra/database/prisma ./infra/database/prisma

# Generar Prisma Client contra las deps de produccion instaladas.
RUN pnpm --filter @inverai/database exec prisma generate --schema=prisma/schema.prisma

RUN chown -R inverai:inverai /app
USER inverai
EXPOSE 4000

HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:4000/api/v1/health || exit 1

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "apps/api-orchestrator/dist/main.js"]
