FROM node:20-alpine AS builder
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@9 --activate

COPY pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/api-orchestrator/package.json apps/api-orchestrator/tsconfig.json apps/api-orchestrator/tsconfig.build.json apps/api-orchestrator/nest-cli.json apps/api-orchestrator/.swcrc ./apps/api-orchestrator/
COPY infra/database/package.json ./infra/database/

RUN pnpm install --frozen-lockfile

COPY . .
RUN npx prisma generate --schema=infra/database/prisma/schema.prisma
RUN pnpm --filter @inverai/api-orchestrator build

FROM node:20-alpine AS runner
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@9 --activate && \
    addgroup -S inverai && adduser -S inverai -G inverai && \
    apk add --no-cache git ca-certificates

COPY --from=builder /app/node_modules /app/node_modules
COPY --from=builder /app/packages /app/packages
COPY --from=builder /app/apps/api-orchestrator/dist /app/apps/api-orchestrator/dist
COPY --from=builder /app/apps/api-orchestrator/package.json /app/apps/api-orchestrator/
COPY --from=builder /app/infra/database/prisma /app/infra/database/prisma
COPY --from=builder /app/pnpm-lock.yaml /app/pnpm-lock.yaml

RUN npx prisma generate --schema=infra/database/prisma/schema.prisma

USER inverai
EXPOSE 4000
CMD ["node", "apps/api-orchestrator/dist/main.js"]
