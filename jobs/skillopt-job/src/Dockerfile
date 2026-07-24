FROM node:20.18.1-alpine3.20@sha256:8e0bcd40239ed08d0e3d73720beda4aee57c3217bbd6f3e1e8d161331ffe454a

RUN addgroup -S inverai && adduser -S inverai -G inverai

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/contracts/package.json ./packages/contracts/package.json
COPY jobs/skillopt-job/package.json ./jobs/skillopt-job/package.json

RUN corepack enable && corepack prepare pnpm@9.15.0 --activate && \
    pnpm install --frozen-lockfile --prod --filter @inverai/skillopt-job

COPY packages/contracts/ ./packages/contracts/
COPY jobs/skillopt-job/ ./jobs/skillopt-job/

RUN pnpm --filter @inverai/skillopt-job build

USER inverai

ENV NODE_ENV=production

CMD ["node", "dist/index.js"]
