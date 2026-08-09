FROM node:20-alpine AS builder
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@9 --activate

COPY pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY services/opencode-runtime/package.json services/opencode-runtime/tsconfig.json ./services/opencode-runtime/
COPY packages/contracts/package.json ./packages/contracts/
COPY services/sandbox-manager/package.json ./services/sandbox-manager/

RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm --filter @inverai/contracts build
RUN pnpm --filter @inverai/sandbox-manager build
RUN pnpm --filter @inverai/opencode-runtime build

FROM node:20-alpine AS runner
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@9 --activate && \
    addgroup -S inverai && adduser -S inverai -G inverai

COPY --from=builder /app/node_modules /app/node_modules
COPY --from=builder /app/packages /app/packages
COPY --from=builder /app/services/opencode-runtime/dist /app/services/opencode-runtime/dist
COPY --from=builder /app/services/opencode-runtime/package.json /app/services/opencode-runtime/
COPY --from=builder /app/services/sandbox-manager/dist /app/services/sandbox-manager/dist
COPY --from=builder /app/services/sandbox-manager/package.json /app/services/sandbox-manager/
COPY --from=builder /app/services/sandbox-manager/node_modules /app/services/sandbox-manager/node_modules

USER inverai
EXPOSE 7070
CMD ["node", "services/opencode-runtime/dist/index.js"]
