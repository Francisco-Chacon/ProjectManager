# syntax=docker/dockerfile:1.7
# =============================================================================
# InverAI — apps/api-orchestrator (NestJS Backend) — PRODUCTION IMAGE
# =============================================================================
# Stage unico: instala deps, compila, genera Prisma, limpia devDeps.
# Evita problemas de symlinks de pnpm entre stages COPY --from=.
# =============================================================================

ARG NODE_VERSION=22-alpine
ARG PNPM_VERSION=9

FROM node:${NODE_VERSION}
WORKDIR /app
ENV CI=true
ENV NODE_ENV=production
ENV PORT=4000
ENV HUSKY=0

RUN corepack enable && corepack prepare pnpm@${PNPM_VERSION} --activate && \
    addgroup -S inverai && adduser -S inverai -G inverai && \
    apk add --no-cache git ca-certificates wget tini openssl

# ─── (1) Copiar TODOS los manifiestos del workspace ─────────────────────
# pnpm install --frozen-lockfile necesita que CADA importer del lockfile
# tenga su package.json presente, aunque no sea dependencia directa.
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json tsconfig.base.json ./

# apps
COPY apps/api-orchestrator/package.json apps/api-orchestrator/tsconfig.json apps/api-orchestrator/tsconfig.build.json apps/api-orchestrator/nest-cli.json apps/api-orchestrator/.swcrc ./apps/api-orchestrator/
COPY apps/web/package.json ./apps/web/

# packages
COPY packages/agent-runtime-adapters/package.json ./packages/agent-runtime-adapters/
COPY packages/authorization/package.json ./packages/authorization/
COPY packages/contracts/package.json ./packages/contracts/
COPY packages/domain/package.json ./packages/domain/
COPY packages/eslint-config/package.json ./packages/eslint-config/
COPY packages/forgejo-adapter/package.json ./packages/forgejo-adapter/
COPY packages/github-adapter/package.json ./packages/github-adapter/
COPY packages/observability/package.json ./packages/observability/
COPY packages/provider-adapters/package.json ./packages/provider-adapters/
COPY packages/secret-manager-adapters/package.json ./packages/secret-manager-adapters/
COPY packages/storage-adapters/package.json ./packages/storage-adapters/
COPY packages/testing/package.json ./packages/testing/

# jobs
COPY jobs/graphify-job/package.json ./jobs/graphify-job/
COPY jobs/skillopt-job/package.json ./jobs/skillopt-job/

# infra
COPY infra/database/package.json ./infra/database/

# services (no se compilan, pero pnpm necesita sus package.json)
COPY services/codebase-memory-mcp/package.json ./services/codebase-memory-mcp/
COPY services/hermes-agent/package.json ./services/hermes-agent/
COPY services/opencode-runtime/package.json ./services/opencode-runtime/
COPY services/pi-worker/package.json ./services/pi-worker/
COPY services/sandbox-manager/package.json ./services/sandbox-manager/

# ─── (2) Instalar TODAS las deps (incluyendo dev) para compilar ─────────
RUN NODE_ENV=development pnpm install --frozen-lockfile \
    --network-concurrency=4 --child-concurrency=2

# ─── (3) Copiar codigo fuente ───────────────────────────────────────────
COPY . .

# ─── (4) Generar Prisma Client ──────────────────────────────────────────
RUN pnpm --filter @inverai/database exec prisma generate --schema=prisma/schema.prisma

# ─── (5) Compilar en orden topologico ───────────────────────────────────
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

# ─── (6) Eliminar devDeps ───────────────────────────────────────────────
# IMPORTANTE: borrar el script prepare ANTES de prune, porque prune
# elimina husky (devDep) y luego intenta ejecutar "prepare": "husky"
# que ya no existe → ELIFECYCLE crash.
RUN npm pkg delete scripts.prepare && \
    pnpm prune --prod && \
    pnpm store prune && \
    rm -rf /tmp/*

# Los archivos de root ya son legibles (644/755). Solo chown dirs que necesiten escritura en runtime.
USER inverai
EXPOSE 4000

HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:4000/api/v1/health || exit 1

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "apps/api-orchestrator/dist/main.js"]
