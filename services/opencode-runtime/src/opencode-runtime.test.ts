import { describe, it } from "node:test";
import { strict as assert } from "node:assert";

void describe("OpenCodeRuntime exports", () => {
  void it("runtime service module can be imported", async () => {
    const mod = await import("./runtime.service");
    assert.ok(typeof mod.OpenCodeRuntimeService === "function");
  });
});
