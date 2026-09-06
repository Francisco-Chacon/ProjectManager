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

# (1) Copiar manifiestos para cachear instalacion.
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY apps/api-orchestrator/package.json apps/api-orchestrator/tsconfig.json apps/api-orchestrator/tsconfig.build.json apps/api-orchestrator/nest-cli.json apps/api-orchestrator/.swcrc ./apps/api-orchestrator/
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
COPY jobs/graphify-job/package.json ./jobs/graphify-job/
COPY jobs/skillopt-job/package.json ./jobs/skillopt-job/
COPY infra/database/package.json ./infra/database/

# (2) Instalar TODAS las deps (incluyendo dev) para poder compilar.
# NODE_ENV=production se setea despues del build.
RUN NODE_ENV=development pnpm install --frozen-lockfile \
    --network-concurrency=4 --child-concurrency=2

# (3) Copiar codigo fuente.
COPY . .

# (4) Generar Prisma Client.
RUN pnpm --filter @inverai/database exec prisma generate --schema=prisma/schema.prisma

# (5) Compilar en orden topologico.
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

# (6) Eliminar devDeps para reducir imagen final.
RUN pnpm prune --prod && \
    pnpm store prune && \
    rm -rf /tmp/*

RUN chown -R inverai:inverai /app
USER inverai
EXPOSE 4000

HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:4000/api/v1/health || exit 1

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "apps/api-orchestrator/dist/main.js"]
