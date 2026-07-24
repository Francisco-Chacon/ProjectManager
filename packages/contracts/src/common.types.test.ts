import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { AppError } from "./common.types";

void describe("AppError", () => {
  void it("creates an error with code and message", () => {
    const err = new AppError("TEST_ERR", "something went wrong");
    assert.strictEqual(err.name, "AppError");
    assert.strictEqual(err.code, "TEST_ERR");
    assert.strictEqual(err.message, "something went wrong");
    assert.strictEqual(err.details, undefined);
    assert.ok(err instanceof Error);
    assert.ok(err instanceof AppError);
  });

  void it("creates an error with optional details", () => {
    const err = new AppError("VALIDATION", "invalid input", "field 'email' is required");
    assert.strictEqual(err.code, "VALIDATION");
    assert.strictEqual(err.details, "field 'email' is required");
  });

  void it("can be used as a Result error type", () => {
    const err = new AppError("NOT_FOUND", "resource missing");
    const result: { ok: false; error: AppError } = { ok: false, error: err };
    assert.strictEqual(result.ok, false);
    assert.strictEqual(result.error.code, "NOT_FOUND");
  });
});
