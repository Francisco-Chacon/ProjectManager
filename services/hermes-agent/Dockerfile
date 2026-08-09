FROM node:20-alpine AS builder
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@9 --activate

COPY pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY services/hermes-agent/package.json services/hermes-agent/tsconfig.json ./services/hermes-agent/
COPY packages/contracts/package.json ./packages/contracts/
COPY packages/github-adapter/package.json ./packages/github-adapter/

RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm --filter @inverai/hermes-agent build

FROM node:20-alpine AS runner
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@9 --activate && \
    addgroup -S inverai && adduser -S inverai -G inverai && \
    npm install -g @opencode/cli

COPY --from=builder /app/node_modules /app/node_modules
COPY --from=builder /app/packages /app/packages
COPY --from=builder /app/services/hermes-agent/dist /app/services/hermes-agent/dist
COPY --from=builder /app/services/hermes-agent/package.json /app/services/hermes-agent/

USER inverai
EXPOSE 5001
CMD ["node", "services/hermes-agent/dist/index.js"]
