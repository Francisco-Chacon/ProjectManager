# syntax=docker/dockerfile:1.7
# =============================================================================
# InverAI — apps/web (Next.js Frontend) — PRODUCTION IMAGE
# =============================================================================
# Multi-stage build que produce la imagen lista para produccion usando el
# output "standalone" de Next.js (configurado en apps/web/next.config.ts).
#
# Build context: raiz del monorepo.
# Ejemplo:
#   docker build -f apps/web/Dockerfile \
#     --build-arg API_UPSTREAM_URL=http://api-orchestrator:4000 \
#     -t inverai/web:0.0.1 .
# =============================================================================

ARG NODE_VERSION=20-alpine
ARG PNPM_VERSION=9

# ---------- 1. deps (cache de dependencias) ----------
FROM node:${NODE_VERSION} AS deps
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@${PNPM_VERSION} --activate

COPY pnpm-lock.yaml pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY apps/web/package.json apps/web/tsconfig.json apps/web/next.config.ts apps/web/tailwind.config.ts apps/web/postcss.config.mjs ./apps/web/
COPY packages/contracts/package.json ./packages/contracts/
COPY packages/domain/package.json ./packages/domain/

RUN pnpm install --frozen-lockfile

# ---------- 2. builder (compila web + paquetes workspace) ----------
FROM node:${NODE_VERSION} AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
RUN corepack enable && corepack prepare pnpm@${PNPM_VERSION} --activate

COPY --from=deps /app/node_modules /app/node_modules
COPY --from=deps /app/apps/web/node_modules /app/apps/web/node_modules
COPY . .

# Compilar paquetes workspace de los que depende apps/web
RUN pnpm --filter @inverai/contracts build
RUN pnpm --filter @inverai/domain build

# Build de Next.js (produce .next/standalone + .next/static)
WORKDIR /app/apps/web
RUN pnpm build

# ---------- 3. runner (imagen final, non-root) ----------
FROM node:${NODE_VERSION} AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV API_UPSTREAM_URL=http://api-orchestrator:4000

RUN corepack disable && \
    addgroup -S inverai && adduser -S inverai -G inverai && \
    apk add --no-cache wget ca-certificates

# Next.js standalone incluye el server.js en /app/apps/web y un subset de
# node_modules con las deps necesarias. Ademas hay que copiar .next/static
# y public/ manualmente.
COPY --from=builder --chown=inverai:inverai /app/apps/web/.next/standalone ./
COPY --from=builder --chown=inverai:inverai /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=inverai:inverai /app/apps/web/public ./apps/web/public

USER inverai
EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000 || exit 1

CMD ["node", "apps/web/server.js"]
