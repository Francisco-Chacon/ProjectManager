FROM alpine:3.21 AS builder

RUN apk add --no-cache git make cmake g++ gcc curl wget ffmpeg-dev bash

WORKDIR /build
RUN git clone --depth 1 https://github.com/ggerganov/whisper.cpp.git .

RUN cmake -B build && cmake --build build --config Release -j$(nproc)

# Download Spanish-optimized base model (~142 MB)
RUN bash models/download-ggml-model.sh base

# Collect shared libraries for the runner stage
RUN mkdir -p /build/libs && find build -name "*.so" -exec cp {} /build/libs/ \; 2>/dev/null || true

FROM alpine:3.21 AS runner

RUN apk add --no-cache libstdc++ libgcc ffmpeg curl

COPY --from=builder /build/build/bin/whisper-server /usr/local/bin/whisper-server
COPY --from=builder /build/libs/ /usr/local/lib/
COPY --from=builder /build/models/ggml-base.bin /models/ggml-base.bin

ENV LD_LIBRARY_PATH=/usr/local/lib

RUN addgroup -S whisper && adduser -S whisper -G whisper
USER whisper

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD curl -f http://localhost:8080/health || exit 1

CMD ["whisper-server", "--model", "/models/ggml-base.bin", "--host", "0.0.0.0", "--port", "8080", "--language", "auto"]
