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
#
# NOTAS DE COMPATIBILIDAD
#  - Stage unico (no se separan deps/builder) para evitar el problema de
#    junctions de Windows al cruzar entre stages via COPY --from=.
#  - El orden de COPY respeta el cache de Docker:
#      1) package.json + lockfile -> se cachea salvo cambios en deps
#      2) pnpm install            -> costoso, se reutiliza si deps no cambian
#      3) COPY . .                -> resto del codigo fuente (rapido)
# =============================================================================

ARG NODE_VERSION=22-alpine
ARG PNPM_VERSION=9

# ---------- 1. builder (instala deps + compila) ----------
FROM node:${NODE_VERSION} AS builder
WORKDIR /app
ENV CI=true
ENV NEXT_TELEMETRY_DISABLED=1

# Instalar corepack y pnpm con la version fijada por el repo.
RUN corepack enable && corepack prepare pnpm@${PNPM_VERSION} --activate

# (1) Copiar SOLO package.json + lockfile + configs para cachear la instalacion.
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY apps/web/package.json apps/web/tsconfig.json apps/web/next.config.ts apps/web/tailwind.config.ts apps/web/postcss.config.mjs ./apps/web/
COPY packages/contracts/package.json ./packages/contracts/
COPY packages/domain/package.json ./packages/domain/

# (2) Instalar dependencias. --network-concurrency=4 y --child-concurrency=2
# evitan EAGAIN bajo carga en runners con recursos limitados.
RUN pnpm install --frozen-lockfile --prod=false \
    --network-concurrency=4 --child-concurrency=2

# (3) Copiar el resto del codigo fuente (.dockerignore excluye node_modules,
# por lo que los symlinks de pnpm no se ven afectados).
COPY . .

# Compilar paquetes workspace de los que depende apps/web
RUN pnpm --filter @inverai/contracts build && \
    pnpm --filter @inverai/domain build

# Build de Next.js (produce .next/standalone + .next/static)
WORKDIR /app/apps/web
RUN pnpm build

# Limpiar caches y archivos no necesarios para runtime.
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
