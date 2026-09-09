# syntax=docker/dockerfile:1.7
# =============================================================================
# InverAI — apps/web (Next.js Frontend) — PRODUCTION IMAGE
# =============================================================================
# Multi-stage build con output standalone de Next.js.
# Build context: raiz del monorepo.
# =============================================================================

ARG NODE_VERSION=22-alpine
ARG PNPM_VERSION=9

# ---------- 1. builder (instala deps + compila) ----------
FROM node:${NODE_VERSION} AS builder
WORKDIR /app
ENV CI=true
ENV NEXT_TELEMETRY_DISABLED=1
ENV HUSKY=0

RUN corepack enable && corepack prepare pnpm@${PNPM_VERSION} --activate

# ─── (1) Copiar TODOS los manifiestos del workspace ─────────────────────
# pnpm install --frozen-lockfile necesita que CADA importer del lockfile
# tenga su package.json presente, aunque no sea dependencia directa.
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json tsconfig.base.json ./

# apps
COPY apps/web/package.json apps/web/tsconfig.json apps/web/next.config.ts apps/web/tailwind.config.ts apps/web/postcss.config.mjs ./apps/web/
COPY apps/api-orchestrator/package.json ./apps/api-orchestrator/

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

# ─── (2) Instalar dependencias ──────────────────────────────────────────
RUN pnpm install --frozen-lockfile --prod=false \
    --network-concurrency=4 --child-concurrency=2

# ─── (3) Copiar codigo fuente ──────────────────────────────────────────
COPY . .

# Compilar paquetes workspace de los que depende apps/web
RUN pnpm --filter @inverai/contracts build && \
    pnpm --filter @inverai/domain build

# Build de Next.js (produce .next/standalone + .next/static)
ENV API_UPSTREAM_URL=http://api-orchestrator:4000
WORKDIR /app/apps/web
RUN pnpm build

# Limpiar caches.
WORKDIR /app
RUN pnpm store prune && \
    rm -rf /app/packages/*/.git /app/packages/*/src /app/apps/*/src /tmp/*

# ---------- 2. runner (imagen final, non-root) ----------
FROM node:${NODE_VERSION} AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV API_UPSTREAM_URL=http://api-orchestrator:4000

RUN addgroup -S inverai && adduser -S inverai -G inverai && \
    apk add --no-cache wget ca-certificates

COPY --from=builder --chown=inverai:inverai /app/apps/web/.next/standalone ./
COPY --from=builder --chown=inverai:inverai /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=inverai:inverai /app/apps/web/public ./apps/web/public

USER inverai
EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000 || exit 1

CMD ["node", "apps/web/server.js"]
