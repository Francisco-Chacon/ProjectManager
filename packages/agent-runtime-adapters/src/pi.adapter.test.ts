import { describe, it } from "node:test";
import assert from "node:assert";
import { PiAdapter } from "./pi.adapter";

describe("PiAdapter", () => {
  it("constructs properly", () => {
    const adapter = new PiAdapter();
    assert.ok(adapter instanceof PiAdapter);
  });

  it("executeTask returns a Result type when HTTP call fails", async () => {
    const adapter = new PiAdapter();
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
        runtime: "pi",
        version: "v0.1.0",
        hash: "abc",
        image: "pi:latest",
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
      },
    );
    assert.ok("ok" in result);
    assert.strictEqual(result.ok, false);
    assert.ok(result.error !== undefined);
  });

  it("getStatus returns a Result type when HTTP call fails", async () => {
    const adapter = new PiAdapter();
    const result = await adapter.getStatus("task-1" as never, "run-1" as never, "corr-1" as never);
    assert.ok("ok" in result);
    assert.strictEqual(result.ok, false);
    assert.ok(result.error !== undefined);
  });

  it("cancelTask returns a Result type when HTTP call fails", async () => {
    const adapter = new PiAdapter();
    const result = await adapter.cancelTask("task-1" as never, "run-1" as never, "corr-1" as never);
    assert.ok("ok" in result);
    assert.strictEqual(result.ok, false);
    assert.ok(result.error !== undefined);
  });

  it("registerRuntime returns a Result type when HTTP call fails", async () => {
    const adapter = new PiAdapter();
    const result = await adapter.registerRuntime({
      runtime: "pi",
      version: "v0.1.0",
      hash: "abc",
      image: "pi:latest",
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

  it("verifyRuntime returns ok:true with value:true (no HTTP call)", async () => {
    const adapter = new PiAdapter();
    const result = await adapter.verifyRuntime("pi", "v0.1.0");
    assert.deepStrictEqual(result, { ok: true, value: true });
  });

  it("enforces worktree lock", async () => {
    const adapter = new PiAdapter();
    const context = {
      taskId: "task-lock" as never,
      runId: "run-lock" as never,
      correlationId: "corr-lock" as never,
      organizationId: "org-1" as never,
      projectId: "proj-1" as never,
      repositoryId: "repo-lock" as never,
      worktreeId: "wt-lock" as never,
      sessionId: "sess-1" as never,
      userId: "user-1" as never,
      description: "lock test",
      skills: [],
      dataClassification: "internal" as never,
      branch: "main",
      baseCommit: "abc123",
      timeoutSeconds: 30,
      environmentVariables: {},
    };
    const config = {
      runtime: "pi",
      version: "v0.1.0",
      hash: "abc",
      image: "pi:latest",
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
    };

    const firstCall = adapter.executeTask(context, config);
    const secondCall = adapter.executeTask(context, config);

    const [first, second] = await Promise.all([firstCall, secondCall]);
    assert.strictEqual(first.ok, false);
    assert.strictEqual(second.ok, false);
    if (!second.ok) {
      assert.strictEqual((second.error as unknown as Record<string, string>).code, "WORKTREE_LOCKED");
    }
  });
});
