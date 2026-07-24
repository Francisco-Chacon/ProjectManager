import { describe, it } from "node:test";
import assert from "node:assert";
import { OpenCodeAdapter } from "./opencode.adapter";

describe("OpenCodeAdapter", () => {
  it("constructs properly", () => {
    const adapter = new OpenCodeAdapter();
    assert.ok(adapter instanceof OpenCodeAdapter);
  });

  it("executeTask returns a Result type when HTTP call fails", async () => {
    process.env["OPENCODE_EXEC_URL"] = "http://127.0.0.1:1";
    const adapter = new OpenCodeAdapter();
    const result = await adapter.executeTask(
      {
        taskId: "task-1" as never,
        runId: "run-1" as never,
        correlationId: "corr-1" as never,
        organizationId: "org-1" as never,
        projectId: "proj-1" as never,
        repositoryId: "repo-1" as never,
        worktreeId: "wt-1" as never,
        sessionId: "sess-1" as never,
        userId: "user-1" as never,
        description: "test task",
        skills: [],
        dataClassification: "internal" as never,
        branch: "main",
        baseCommit: "abc123",
        timeoutSeconds: 30,
        environmentVariables: {},
      },
      {
        runtime: "opencode",
        version: "v0.8.0",
        hash: "abc",
        image: "opencode:latest",
        tools: [],
        permissions: {
          allowedPaths: ["/tmp"],
          allowedCommands: ["ls"],
          allowedNetworkDestinations: [],
          canModifyFiles: false,
          canExecuteCommands: false,
          canAccessNetwork: false,
        },
        limits: {
          maxCpuCores: 1,
          maxMemoryMb: 512,
          maxDiskMb: 1024,
          maxProcesses: 10,
          maxTimeoutSeconds: 60,
        },
      },
    );
    assert.ok("ok" in result);
    assert.strictEqual(result.ok, false);
    assert.ok(result.error !== undefined);
  });

  it("getStatus returns a Result type when HTTP call fails", async () => {
    process.env["OPENCODE_EXEC_URL"] = "http://127.0.0.1:1";
    const adapter = new OpenCodeAdapter();
    const result = await adapter.getStatus("task-1" as never, "run-1" as never, "corr-1" as never);
    assert.ok("ok" in result);
    assert.strictEqual(result.ok, false);
    assert.ok(result.error !== undefined);
  });

  it("cancelTask returns a Result type when HTTP call fails", async () => {
    process.env["OPENCODE_EXEC_URL"] = "http://127.0.0.1:1";
    const adapter = new OpenCodeAdapter();
    const result = await adapter.cancelTask("task-1" as never, "run-1" as never, "corr-1" as never);
    assert.ok("ok" in result);
    assert.strictEqual(result.ok, false);
    assert.ok(result.error !== undefined);
  });

  it("registerRuntime returns a Result type when HTTP call fails", async () => {
    process.env["OPENCODE_EXEC_URL"] = "http://127.0.0.1:1";
    const adapter = new OpenCodeAdapter();
    const result = await adapter.registerRuntime({
      runtime: "opencode",
      version: "v0.8.0",
      hash: "abc",
      image: "opencode:latest",
      tools: [],
      permissions: {
        allowedPaths: [],
        allowedCommands: [],
        allowedNetworkDestinations: [],
        canModifyFiles: false,
        canExecuteCommands: false,
        canAccessNetwork: false,
      },
      limits: {
        maxCpuCores: 1,
        maxMemoryMb: 512,
        maxDiskMb: 1024,
        maxProcesses: 10,
        maxTimeoutSeconds: 60,
      },
    });
    assert.ok("ok" in result);
    assert.strictEqual(result.ok, false);
    assert.ok(result.error !== undefined);
  });

  it("verifyRuntime returns a Result type when HTTP call fails", async () => {
    process.env["OPENCODE_EXEC_URL"] = "http://127.0.0.1:1";
    const adapter = new OpenCodeAdapter();
    const result = await adapter.verifyRuntime("opencode", "v0.8.0");
    assert.ok("ok" in result);
    assert.strictEqual(result.ok, false);
    assert.ok(result.error !== undefined);
  });

  it("throws if OPENCODE_EXEC_URL is not set", () => {
    delete process.env["OPENCODE_EXEC_URL"];
    const adapter = new OpenCodeAdapter();
    assert.throws(
      () => (adapter as unknown as { getExecUrl: (r: string) => string }).getExecUrl("/test"),
      /OPENCODE_EXEC_URL is not configured/,
    );
  });
});
