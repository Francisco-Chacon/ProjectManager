import type { TaskContext, TaskResult } from "@inverai/contracts";
import {
  checkBudget,
  checkPermissions,
  checkMaxFiles,
  checkMaxLines,
  checkSecrets,
  checkScope,
  StopCondition,
} from "./stop-conditions";

function makeContext(overrides: Record<string, unknown> = {}): TaskContext {
  return {
    taskId: "task-001" as any,
    userId: "user-001" as any,
    orgId: "org-001" as any,
    description: "Implement a REST endpoint for user CRUD",
    dataClassification: "internal",
    ...overrides,
  } as unknown as TaskContext;
}

function makeResult(overrides: Record<string, unknown> = {}): TaskResult {
  return {
    success: true,
    runId: "run-001" as any,
    correlationId: "corr-001" as any,
    fileOperations: [],
    commitSha: undefined,
    prUrl: undefined,
    error: undefined,
    ...overrides,
  } as unknown as TaskResult;
}

describe("stop-conditions (real)", () => {
  describe("checkBudget", () => {
    it("should pass when under budget", () => {
      const ctx = makeContext({ maxBudgetInCents: 100 });
      const result = checkBudget(ctx, 50);
      expect(result.passed).toBe(true);
    });

    it("should fail when over budget", () => {
      const ctx = makeContext({ maxBudgetInCents: 100 });
      const result = checkBudget(ctx, 200);
      expect(result.passed).toBe(false);
      expect(result.condition).toBe(StopCondition.BudgetExceeded);
    });

    it("should pass when no budget configured", () => {
      const ctx = makeContext({ maxBudgetInCents: undefined });
      const result = checkBudget(ctx, 999999);
      expect(result.passed).toBe(true);
    });
  });

  describe("checkPermissions", () => {
    it("should pass for agent with public data", () => {
      const ctx = makeContext({ userId: "agent", dataClassification: "public" });
      expect(checkPermissions(ctx).passed).toBe(true);
    });

    it("should pass for normal users", () => {
      const ctx = makeContext({ userId: "user-001" });
      expect(checkPermissions(ctx).passed).toBe(true);
    });
  });

  describe("checkMaxFiles", () => {
    it("should pass when under file limit", () => {
      const result = makeResult({ fileOperations: [{ path: "src/a.ts", content: "a" }] } as any);
      expect(checkMaxFiles(result, 10).passed).toBe(true);
    });

    it("should fail when over file limit", () => {
      const ops = Array.from({ length: 11 }, (_, i) => ({ path: `src/${i}.ts`, content: "x" }));
      const result = makeResult({ fileOperations: ops } as any);
      expect(checkMaxFiles(result, 10).passed).toBe(false);
    });
  });

  describe("checkMaxLines", () => {
    it("should pass when under line limit", () => {
      const result = makeResult({ fileOperations: [{ path: "a.ts", linesAdded: 100 }] } as any);
      expect(checkMaxLines(result, 500).passed).toBe(true);
    });

    it("should fail when over line limit", () => {
      const result = makeResult({ fileOperations: [{ path: "a.ts", linesAdded: 600 }] } as any);
      expect(checkMaxLines(result, 500).passed).toBe(false);
    });
  });

  describe("checkSecrets", () => {
    it("should pass when no secrets in content", () => {
      const result = makeResult({ fileOperations: [{ path: "a.ts", content: "const x = 1;" }] } as any);
      expect(checkSecrets(result).passed).toBe(true);
    });

    it("should fail when API key found in content", () => {
      const result = makeResult({ fileOperations: [{ path: "a.ts", content: "const key = 'sk-abcdefghijklmnopqrstuvwxyz123456';" }] } as any);
      expect(checkSecrets(result).passed).toBe(false);
    });
  });

  describe("checkScope", () => {
    it("should pass for allowed file extensions", () => {
      const ctx = makeContext();
      const result = makeResult({ fileOperations: [{ path: "src/api/users.ts", content: "x" }] } as any);
      expect(checkScope(ctx, result).passed).toBe(true);
    });

    it("should fail for disallowed file extensions", () => {
      const ctx = makeContext();
      const result = makeResult({ fileOperations: [{ path: "malware.exe", content: "x" }] } as any);
      expect(checkScope(ctx, result).passed).toBe(false);
    });
  });
});
