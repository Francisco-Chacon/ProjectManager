# InverAI OpenCode sandbox image.
# Contains a real OpenCode CLI so agents can execute coding tasks.
# The agent resolves the model provider (openrouter, openai, anthropic, ...)
# at runtime from the model prefix + API keys passed as env vars.

FROM node:20-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends git ca-certificates curl bash \
    && rm -rf /var/lib/apt/lists/*

RUN npm install -g opencode-ai@latest \
    && npm cache clean --force

ENV PATH="/usr/local/bin:${PATH}"

WORKDIR /workspace

RUN mkdir -p /workspace && chown node:node /workspace

CMD ["sleep", "infinity"]