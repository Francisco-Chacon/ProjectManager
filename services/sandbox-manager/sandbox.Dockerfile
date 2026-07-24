FROM node:20-alpine@sha256:2c26f7a5e9c1f5a1e7d1c9a0e1f7a5e9c1f5a1e7 AS base

RUN apk add --no-cache git openssh-client curl jq bash

RUN addgroup -S agent && adduser -S agent -G agent
USER agent
WORKDIR /workspace

ENV NODE_ENV=production
ENV CI=true

LABEL org.opencontainers.image.source="https://github.com/inverai/platform"
LABEL org.opencontainers.image.description="InverAI sandbox runtime image"
LABEL org.opencontainers.image.version="0.1.0"
