import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { ok, err, errMessage, computeCost, sanitizeHeadersForLog } from "./utils";

void describe("utils", () => {
  void it("ok creates a success result", () => {
    const result = ok("hello");
    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.value, "hello");
  });

  void it("err creates a failure result with Error", () => {
    const error = new Error("oops");
    const result = err<string>(error);
    assert.strictEqual(result.ok, false);
    assert.strictEqual(result.error, error);
  });

  void it("errMessage creates a failure result with AppError", () => {
    const result = errMessage<string>("failed");
    assert.strictEqual(result.ok, false);
    assert.ok(result.error instanceof Error);
    assert.strictEqual(result.error.message, "failed");
  });

  void it("computeCost calculates cost correctly", () => {
    const cost = computeCost("gpt-4", "openai", {
      promptTokens: 1000,
      completionTokens: 500,
      totalTokens: 1500,
    }, 2.5, 10.0);
    assert.strictEqual(cost.modelId, "gpt-4");
    assert.strictEqual(cost.providerId, "openai");
    assert.strictEqual(cost.promptTokens, 1000);
    assert.strictEqual(cost.completionTokens, 500);
    assert.strictEqual(cost.totalTokens, 1500);
    assert.ok(cost.costInCents > 0);
  });

  void it("computeCost returns zero for free models", () => {
    const cost = computeCost("llama3", "local", {
      promptTokens: 1000,
      completionTokens: 500,
      totalTokens: 1500,
    }, 0, 0);
    assert.strictEqual(cost.costInCents, 0);
  });

  void it("sanitizeHeadersForLog redacts auth headers", () => {
    const headers = sanitizeHeadersForLog({
      Authorization: "Bearer sk-real-key",
      "Content-Type": "application/json",
    });
    assert.strictEqual(headers.Authorization, "Bearer sk-***");
    assert.strictEqual(headers["Content-Type"], "application/json");
  });

  void it("sanitizeHeadersForLog redacts api-key", () => {
    const headers = sanitizeHeadersForLog({ "api-key": "secret123" });
    assert.strictEqual(headers["api-key"], "***");
  });
});
