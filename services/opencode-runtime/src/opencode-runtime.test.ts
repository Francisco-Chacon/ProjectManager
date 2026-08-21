import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { isTransientProviderError, resolveFallbackModels, toOpenRouterModel, buildImplementationPrompt, extractUsageFromLine, routeModelByProvider } from "./runtime.service";

void describe("OpenCodeRuntime exports", () => {
  void it("runtime service module can be imported", async () => {
    const mod = await import("./runtime.service");
    assert.ok(typeof mod.OpenCodeRuntimeService === "function");
  });
});

void describe("isTransientProviderError", () => {
  void it("detects transient provider errors", () => {
    assert.ok(isTransientProviderError("Unexpected server error. Check server logs for details."));
    assert.ok(isTransientProviderError("rate limit exceeded"));
    assert.ok(isTransientProviderError("Service unavailable"));
    assert.ok(isTransientProviderError("Request timed out"));
    assert.ok(isTransientProviderError("HTTP 503"));
    assert.ok(isTransientProviderError("HTTP 500"));
    assert.ok(isTransientProviderError("upstream provider failed"));
  });

  void it("does not flag permanent errors", () => {
    assert.equal(isTransientProviderError("Missing Authentication header"), false);
    assert.equal(isTransientProviderError("Model not found"), false);
    assert.equal(isTransientProviderError("Invalid API key"), false);
    assert.equal(isTransientProviderError(undefined), false);
    assert.equal(isTransientProviderError(""), false);
  });
});

void describe("toOpenRouterModel", () => {
  void it("adds openrouter/ prefix to bare model ids", () => {
    assert.equal(toOpenRouterModel("poolside/laguna-s-2.1:free"), "openrouter/poolside/laguna-s-2.1:free");
    assert.equal(toOpenRouterModel("openai/gpt-oss-20b:free"), "openrouter/openai/gpt-oss-20b:free");
  });

  void it("does not double-prefix", () => {
    assert.equal(toOpenRouterModel("openrouter/openai/gpt-oss-20b:free"), "openrouter/openai/gpt-oss-20b:free");
  });

  void it("handles empty string", () => {
    assert.equal(toOpenRouterModel(""), "");
  });
});

void describe("buildImplementationPrompt", () => {
  void it("wraps the task with a directive to implement exactly without deviating", () => {
    const prompt = buildImplementationPrompt("Construir un sistema de facturación");
    assert.ok(prompt.includes("EXACTAMENTE"));
    assert.ok(prompt.includes("Construir un sistema de facturación"));
  });

  void it("has a fallback when description is empty", () => {
    const prompt = buildImplementationPrompt("");
    assert.ok(prompt.includes("Implementar la tarea descrita en este repositorio"));
  });

  void it("injects skills into the prompt when provided", () => {
    const prompt = buildImplementationPrompt("Tarea", [
      { name: "nestjs-crud", description: "Patrones de CRUD en NestJS" },
      { name: "nextjs-app", description: "Convenciones de Next.js App Router" },
    ]);
    assert.ok(prompt.includes("## SKILLS DISPONIBLES"));
    assert.ok(prompt.includes("nestjs-crud"));
    assert.ok(prompt.includes("nextjs-app"));
  });

  void it("does not add skills section when none provided", () => {
    const prompt = buildImplementationPrompt("Tarea");
    assert.ok(!prompt.includes("SKILLS DISPONIBLES"));
  });
});

void describe("extractUsageFromLine", () => {
  void it("extracts tokens and cost from step_finish event", () => {
    const line = '{"type":"step_finish","part":{"id":"prt_1","tokens":{"total":7517,"input":6991,"output":382}},"cost":0}';
    const usage = extractUsageFromLine(line);
    assert.ok(usage);
    assert.equal(usage!.tokens, 7517);
    assert.equal(usage!.costInCents, 0);
  });

  void it("converts cost dollars to cents", () => {
    const line = '{"type":"step_finish","part":{"id":"prt_1","tokens":{"total":1000}},"cost":0.0123}';
    const usage = extractUsageFromLine(line);
    assert.ok(usage);
    assert.equal(usage!.tokens, 1000);
    assert.equal(usage!.costInCents, 1);
  });

  void it("returns null for non-usage lines", () => {
    assert.equal(extractUsageFromLine("no-json"), null);
    assert.equal(extractUsageFromLine('{"type":"text","text":"hola"}'), null);
    assert.equal(extractUsageFromLine(""), null);
  });
});

void describe("routeModelByProvider", () => {
  void it("routes openrouter models with openrouter/ prefix", () => {
    assert.equal(routeModelByProvider("poolside/laguna-s-2.1:free", "openrouter"), "openrouter/poolside/laguna-s-2.1:free");
    assert.equal(routeModelByProvider("openai/gpt-4o", "openrouter"), "openrouter/openai/gpt-4o");
  });

  void it("routes ollama models with ollama-cloud/ prefix", () => {
    assert.equal(routeModelByProvider("deepseek-v4-flash:0731", "ollama"), "ollama-cloud/deepseek-v4-flash:0731");
  });

  void it("routes openai models with openai/ prefix", () => {
    assert.equal(routeModelByProvider("gpt-5", "openai"), "openai/gpt-5");
  });

  void it("does not double-prefix when already correct", () => {
    assert.equal(routeModelByProvider("ollama-cloud/deepseek-v4-flash:0731", "ollama"), "ollama-cloud/deepseek-v4-flash:0731");
    assert.equal(routeModelByProvider("openai/gpt-5", "openai"), "openai/gpt-5");
  });

  void it("defaults to openrouter when provider unknown", () => {
    assert.equal(routeModelByProvider("some/model", "unknown"), "openrouter/some/model");
    assert.equal(routeModelByProvider("gpt-4o", undefined), "openrouter/gpt-4o");
  });
});

void describe("resolveFallbackModels", () => {
  void it("returns default fallbacks when no env configured", () => {
    const previous = process.env["OPENCODE_FALLBACK_MODELS"];
    delete process.env["OPENCODE_FALLBACK_MODELS"];
    const models = resolveFallbackModels();
    assert.ok(models.length > 0);
    assert.ok(models.includes("openai/gpt-oss-20b:free"));
    if (previous) process.env["OPENCODE_FALLBACK_MODELS"] = previous;
  });

  void it("returns configured fallbacks when env set", () => {
    const previous = process.env["OPENCODE_FALLBACK_MODELS"];
    process.env["OPENCODE_FALLBACK_MODELS"] = "model-a, model-b ,model-c";
    const models = resolveFallbackModels();
    assert.deepEqual(models, ["model-a", "model-b", "model-c"]);
    if (previous) process.env["OPENCODE_FALLBACK_MODELS"] = previous;
    else delete process.env["OPENCODE_FALLBACK_MODELS"];
  });
});
