import { describe, it } from "node:test";
import assert from "node:assert";

describe("observability package", () => {
  it("placeholder returns expected string", async () => {
    const { placeholder } = await import("./index");
    assert.strictEqual(
      placeholder(),
      "Observability package — real implementation with Pino, OpenTelemetry, and Prometheus",
    );
  });

  it("redactSecrets redacts API keys", async () => {
    const { redactSecrets } = await import("./index");
    const result = redactSecrets({ apiKey: "sk-proj-1234567890123456789012345678901234567890" }) as Record<string, unknown>;
    assert.strictEqual(result["apiKey"], "sk-[REDACTED]");
  });

  it("redactSecrets redacts JWT tokens", async () => {
    const { redactSecrets } = await import("./index");
    const jwt = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIn0.dkjfhakjshfkjashfkjashdfkjhaskjdhf";
    const result = redactSecrets(jwt) as string;
    assert.ok(result.includes("[JWT REDACTED]"));
  });

  it("redactSecrets handles non-object values", async () => {
    const { redactSecrets } = await import("./index");
    assert.strictEqual(redactSecrets(42), 42);
    assert.strictEqual(redactSecrets(null), null);
    assert.strictEqual(redactSecrets("hello"), "hello");
  });

  it("createLogger returns a logger instance", async () => {
    const { createLogger } = await import("./index");
    const logger = createLogger({ level: "silent" });
    assert.ok(logger);
    assert.strictEqual(typeof logger.info, "function");
  });

  it("getLogger returns a logger", async () => {
    const { getLogger, resetLogger } = await import("./index");
    resetLogger();
    const logger = getLogger();
    assert.ok(logger);
    assert.strictEqual(typeof logger.info, "function");
  });

  it("metrics helpers exist and are callable", async () => {
    const {
      recordProviderCall,
      recordTaskOutcome,
      recordSecurityIncident,
      recordPermissionIncident,
      recordFallback,
      recordRagQuality,
      recordSandboxConsumption,
      getMetricsRegistry,
    } = await import("./index");

    recordProviderCall({
      organizationId: "org-1",
      provider: "openai",
      operation: "chat",
      durationMs: 100,
      success: true,
    });

    recordTaskOutcome("org-1", "success", { prompt: 100, completion: 50 }, 5);

    recordSecurityIncident("org-1", "prompt_injection");
    recordPermissionIncident("org-1", "organization", "read");
    recordFallback("org-1", "openai", "anthropic", "rate_limit");
    recordRagQuality("org-1", 0.85, 0.75);
    recordSandboxConsumption("org-1", "cpu_seconds", 42);

    const registry = getMetricsRegistry();
    const metrics = await registry.metrics();
    assert.ok(metrics.length > 0);
  });

  it("getMetricsRegistry returns the default registry", async () => {
    const { getMetricsRegistry, metricsRegistry } = await import("./index");
    assert.strictEqual(getMetricsRegistry(), metricsRegistry);
  });
});
