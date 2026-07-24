import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { CodebaseMCPService } from "./mcp-server";

void describe("CodebaseMCPService", () => {
  void it("getIndexKey builds correct key", () => {
    const svc = new CodebaseMCPService();
    const key = svc.getIndexKey("org-1" as never, "proj-1" as never, "repo-1" as never);
    assert.strictEqual(key, "org-1:proj-1:repo-1");
  });

  void it("query throws for missing index", async () => {
    const svc = new CodebaseMCPService();
    await assert.rejects(
      async () => svc.query("nonexistent", { tool: "search_code", params: {} }),
      { message: /Index not found/ },
    );
  });

  void it("invalidateIndex does not throw for nonexistent key", async () => {
    const svc = new CodebaseMCPService();
    await assert.doesNotReject(
      async () => svc.invalidateIndex("nonexistent"),
    );
  });

  void it("invalidateIndex on nonexistent key does not throw", async () => {
    const svc = new CodebaseMCPService();
    await assert.doesNotReject(
      async () => svc.invalidateIndex("nonexistent"),
    );
  });

  void it("query throws 'not found' for invalidated nonexistent key", async () => {
    const svc = new CodebaseMCPService();
    const key = svc.getIndexKey("org-1" as never, "proj-1" as never, "repo-1" as never);
    await svc.invalidateIndex(key);
    await assert.rejects(
      async () => svc.query(key, { tool: "search_code", params: {} }),
      { message: /not found/ },
    );
  });

  void it("validateAccess returns false for invalid workspace prefix", async () => {
    const svc = new CodebaseMCPService();
    const result = await svc.validateAccess("org:proj:repo", "/invalid/path");
    assert.strictEqual(result, false);
  });

  void it("validateAccess returns false for missing index", async () => {
    const svc = new CodebaseMCPService();
    const result = await svc.validateAccess("nonexistent", "/tmp/codebase-memory/test");
    assert.strictEqual(result, false);
  });
});
