import { trace, SpanStatusCode, context, propagation } from "@opentelemetry/api";
import { NodeSDK } from "@opentelemetry/sdk-node";
import { getNodeAutoInstrumentations } from "@opentelemetry/auto-instrumentations-node";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { Resource } from "@opentelemetry/resources";
import { SemanticResourceAttributes } from "@opentelemetry/semantic-conventions";

const SDK_LOCK = { initialized: false };

export function initTracer(serviceName: string): void {
  if (SDK_LOCK.initialized) {
    return;
  }

  const otlpEndpoint = process.env["OTEL_EXPORTER_OTLP_ENDPOINT"];
  if (!otlpEndpoint) {
    console.log(
      `[tracing] OTEL_EXPORTER_OTLP_ENDPOINT not set — skipping OTel initialization. ` +
      `Set this env var to enable distributed tracing.`,
    );
    SDK_LOCK.initialized = true;
    return;
  }

  const resource = new Resource({
    [SemanticResourceAttributes.SERVICE_NAME]: serviceName,
    [SemanticResourceAttributes.SERVICE_VERSION]:
      process.env["npm_package_version"] ?? "0.0.1",
  });

  const sdk = new NodeSDK({
    resource,
    traceExporter: new OTLPTraceExporter({ url: otlpEndpoint }),
    instrumentations: [
      getNodeAutoInstrumentations({
        "@opentelemetry/instrumentation-fs": { enabled: false },
        "@opentelemetry/instrumentation-http": {
          enabled: true,
        },
        "@opentelemetry/instrumentation-express": { enabled: true },
        "@opentelemetry/instrumentation-nestjs-core": { enabled: true },
      }),
    ],
  });

  sdk.start();

  process.on("SIGTERM", () => {
    sdk
      .shutdown()
      .then(() => console.log("OpenTelemetry SDK shut down successfully"))
      .catch((error: unknown) =>
        console.error("Error shutting down OpenTelemetry SDK", error),
      )
      .finally(() => process.exit(0));
  });

  SDK_LOCK.initialized = true;
}

export interface TracerSpan {
  end(): void;
  setAttribute(key: string, value: string | number | boolean): void;
  addEvent(name: string, attributes?: Record<string, unknown>): void;
  recordException(error: Error): void;
  setStatusOk(): void;
  setStatusError(message: string): void;
}

export function getTracer(name: string) {
  return trace.getTracer(name);
}

export function startSpan(
  name: string,
  attributes?: Record<string, string>,
): TracerSpan {
  const tracer = trace.getTracer("inverai-api");
  const span = tracer.startSpan(name, {
    attributes,
  });

  return {
    end(): void {
      span.end();
    },
    setAttribute(key: string, value: string | number | boolean): void {
      span.setAttribute(key, value);
    },
    addEvent(eventName: string, eventAttributes?: Record<string, unknown>): void {
      span.addEvent(eventName, eventAttributes as Record<string, string | number | boolean>);
    },
    recordException(error: Error): void {
      span.recordException(error);
      span.setStatus({
        code: SpanStatusCode.ERROR,
        message: error.message,
      });
    },
    setStatusOk(): void {
      span.setStatus({ code: SpanStatusCode.OK });
    },
    setStatusError(message: string): void {
      span.setStatus({ code: SpanStatusCode.ERROR, message });
    },
  };
}

export function getActiveContext() {
  return context.active();
}

export function injectContextToHeaders(headers: Record<string, string>): void {
  propagation.inject(context.active(), headers);
}

export function extractContextFromHeaders(
  headers: Record<string, string>,
): ReturnType<typeof context.active> {
  return propagation.extract(context.active(), headers);
}

export { context as otelContext, trace as otelTrace };
