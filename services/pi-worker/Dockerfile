FROM node:20-alpine AS builder
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@9 --activate

COPY pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY services/pi-worker/package.json services/pi-worker/tsconfig.json ./services/pi-worker/
COPY packages/contracts/package.json ./packages/contracts/

RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm --filter @inverai/pi-worker build

FROM node:20-alpine AS runner
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@9 --activate && \
    addgroup -S inverai && adduser -S inverai -G inverai

COPY --from=builder /app/node_modules /app/node_modules
COPY --from=builder /app/packages /app/packages
COPY --from=builder /app/services/pi-worker/dist /app/services/pi-worker/dist
COPY --from=builder /app/services/pi-worker/package.json /app/services/pi-worker/

USER inverai
EXPOSE 9090
CMD ["node", "services/pi-worker/dist/index.js"]
