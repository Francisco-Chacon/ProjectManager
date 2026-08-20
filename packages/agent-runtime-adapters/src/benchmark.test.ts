import { describe, it } from "node:test";
import assert from "node:assert";
import {
  createMockBenchmark,
  recommendRuntime,
  compareRuntimes,
} from "./benchmark";
import type { AgentRuntimePort, TaskResult, Result, TaskContext, AgentRuntimeConfig } from "@inverai/contracts";

describe("createMockBenchmark", () => {
  it("returns an object with the right shape", () => {
    const b = createMockBenchmark("test-runtime");
    assert.ok(typeof b.runtimeName === "string");
    assert.ok(typeof b.taskType === "string");
    assert.ok(typeof b.successRate === "number");
    assert.ok(typeof b.avgDurationMs === "number");
    assert.ok(typeof b.avgTokensUsed === "number");
    assert.ok(typeof b.avgCostCents === "number");
    assert.ok(typeof b.testsPassed === "number");
    assert.ok(typeof b.lintErrors === "number");
    assert.ok(typeof b.humanReviewScore === "number");
    assert.ok(typeof b.retriesNeeded === "number");
    assert.ok(typeof b.fallbackUsed === "boolean");
    assert.ok(typeof b.executedAt === "string");
    assert.strictEqual(b.runtimeName, "test-runtime");
  });

  it("merges overrides correctly", () => {
    const b = createMockBenchmark("test", { successRate: 50, avgCostCents: 10 });
    assert.strictEqual(b.successRate, 50);
    assert.strictEqual(b.avgCostCents, 10);
  });
});

describe("recommendRuntime", () => {
  it("returns 'opencode' for empty list", () => {
    assert.strictEqual(recommendRuntime([]), "opencode");
  });

  it("prefers higher success rate", () => {
    const result = recommendRuntime([
      createMockBenchmark("pi", { successRate: 80 }),
      createMockBenchmark("hermes", { successRate: 95 }),
    ]);
    assert.strictEqual(result, "hermes");
  });

  it("prefers lower cost when success rates are equal", () => {
    const result = recommendRuntime([
      createMockBenchmark("pi", { successRate: 90, avgCostCents: 50 }),
      createMockBenchmark("hermes", { successRate: 90, avgCostCents: 30 }),
    ]);
    assert.strictEqual(result, "hermes");
  });

  it("prefers fewer retries when cost is equal", () => {
    const result = recommendRuntime([
      createMockBenchmark("pi", { successRate: 90, avgCostCents: 30, retriesNeeded: 2 }),
      createMockBenchmark("hermes", { successRate: 90, avgCostCents: 30, retriesNeeded: 0 }),
    ]);
    assert.strictEqual(result, "hermes");
  });

  it("prefers higher human review score as final tiebreaker", () => {
    const result = recommendRuntime([
      createMockBenchmark("pi", { successRate: 90, avgCostCents: 30, retriesNeeded: 0, humanReviewScore: 6 }),
      createMockBenchmark("hermes", { successRate: 90, avgCostCents: 30, retriesNeeded: 0, humanReviewScore: 9 }),
    ]);
    assert.strictEqual(result, "hermes");
  });
});

describe("compareRuntimes", () => {
  it("returns benchmark results for given runtimes", async () => {
    const mockSuccessResult: Result<TaskResult> = {
      ok: true,
      value: {
        taskId: "t1" as never,
        runId: "r1" as never,
        status: "completed",
        summary: "ok",
        fileOperations: [],
        toolExecutions: [],
        branch: "main",
        errors: [],
        warnings: [],
        durationMs: 1000,
        totalTokensUsed: 500,
        totalCostInCents: 10 as never,
        startedAt: new Date().toISOString() as never,
        completedAt: new Date().toISOString() as never,
      },
    };
    const mockFailResult: Result<TaskResult> = {
      ok: false,
      error: new Error("mock failure"),
    };

    let callCount = 0;
    const mockRuntime: AgentRuntimePort = {
      executeTask: async () => {
        callCount++;
        return callCount === 1 ? mockFailResult : mockSuccessResult;
      },
      getStatus: async () => ({ ok: true, value: "completed" as never }),
      getUsage: async () => ({ ok: true, value: { totalTokens: 0, costInCents: 0 } }),
      cancelTask: async () => ({ ok: true, value: undefined }),
      registerRuntime: async () => ({ ok: true, value: undefined }),
      verifyRuntime: async () => ({ ok: true, value: true }),
    };

    const task: TaskContext = {
      taskId: "t1" as never,
      runId: "r1" as never,
      correlationId: "c1" as never,
      organizationId: "o1" as never,
      projectId: "p1" as never,
      repositoryId: "r1" as never,
      worktreeId: "w1" as never,
      sessionId: "s1" as never,
      userId: "u1" as never,
      description: "benchmark test",
      skills: [],
      dataClassification: "internal" as never,
      branch: "main",
      baseCommit: "abc",
      timeoutSeconds: 30,
    };

    const config: AgentRuntimeConfig = {
      runtime: "mock",
      version: "v1",
      hash: "abc",
      image: "mock:latest",
      tools: [],
      permissions: {
        allowedPaths: [],
        allowedCommands: [],
        allowedNetworkDestinations: [],
        canModifyFiles: false,
        canExecuteCommands: false,
        canAccessNetwork: false,
      },
      limits: { maxCpuCores: 1, maxMemoryMb: 512, maxDiskMb: 1024, maxProcesses: 10, maxTimeoutSeconds: 60 },
    };

    const benchmarks = await compareRuntimes(task, config, [mockRuntime], 2);
    assert.ok(Array.isArray(benchmarks));
    assert.strictEqual(benchmarks.length, 1);

    const b = benchmarks[0]!;
    assert.ok(typeof b.runtimeName === "string");
    assert.ok(typeof b.successRate === "number");
    assert.ok(typeof b.avgDurationMs === "number");
    assert.ok(typeof b.testsPassed === "number");
  });
});
