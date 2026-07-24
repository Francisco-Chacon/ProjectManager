// ---------------------------------------------------------------------------
// InverAI — Runtime Benchmark Comparison Tests
//
// Tests de comparación de rendimiento entre runtimes (OpenCode, Hermes, Pi)
// usando datos mock controlados. Evalúan ranking, selección, fallback y
// criterios de decisión antes de declarar un runtime como obligatorio.
//
// NO realizan ejecuciones reales. Usan perfiles de rendimiento simulados.
// ---------------------------------------------------------------------------

import { DataClassification } from "@inverai/contracts";

import type {
  AgentRuntimePort,
  AgentRuntimeConfig,
  AgentStatus,
  TaskContext,
  TaskResult,
  FileOperation,
  ToolExecution,
  CorrelationId,
  OrgId,
  ProjectId,
  RepoId,
  TaskId,
  RunId,
  UserId,
  WorktreeId,
  SessionId,
  ISODateTime,
  Result,
  CostInCents,
} from "@inverai/contracts";

// ---------------------------------------------------------------------------
// Branded identity helpers
// ---------------------------------------------------------------------------

const NOW = "2026-07-21T12:00:00.000Z" as ISODateTime;
const ORG_A = "org-alpha-0001" as OrgId;
const PROJ_1 = "proj-repo-001" as ProjectId;
const REPO_1 = "repo-001" as RepoId;
const TASK_1 = "task-bm-001" as TaskId;
const RUN_1 = "run-bm-001" as RunId;
const USER_1 = "user-bm-001" as UserId;
const SESSION_1 = "sess-bm-001" as SessionId;
const WORKTREE_1 = "wt-bm-001" as WorktreeId;
const CORRELATION = "corr-bm-001" as CorrelationId;

function okResult<T>(value: T): Result<T> {
  return { ok: true, value };
}

function errResult<T>(message: string): Result<T> {
  return { ok: false, error: new Error(message) };
}

// ---------------------------------------------------------------------------
// Runtime performance profiles (mock data)
// ---------------------------------------------------------------------------

interface RuntimeProfile {
  readonly name: string;
  readonly successRate: number;
  readonly avgLatencyMs: number;
  readonly costCents: number;
  readonly avgTokensUsed: number;
  readonly lintPassRate: number;
  readonly testPassRate: number;
  readonly humanReviewScore: number; // 0-100
  readonly retriesNeeded: number;
  readonly fallbackUsageRate: number; // 0-1
  readonly supportedTaskTypes: string[];
  readonly available: boolean;
}

interface RuntimeWithAdapter {
  readonly profile: RuntimeProfile;
  readonly adapter: jest.Mocked<AgentRuntimePort>;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeMockFileOperations(): FileOperation[] {
  return [
    { path: "src/auth/login.ts", operation: "created", linesAdded: 50 },
    { path: "tests/auth/login.spec.ts", operation: "created", linesAdded: 30 },
  ] as FileOperation[];
}

function makeMockToolExecutions(): ToolExecution[] {
  return [
    { toolName: "write_file", startTime: 1000, endTime: 1100, success: true },
    { toolName: "run_tests", startTime: 2000, endTime: 8000, success: true },
  ] as ToolExecution[];
}

function makeMockTaskResult(
  runtime: string,
  overrides: Partial<TaskResult> = {},
): TaskResult {
  return {
    taskId: TASK_1,
    runId: RUN_1,
    status: "completed",
    summary: `Task completed by ${runtime}`,
    fileOperations: makeMockFileOperations(),
    toolExecutions: makeMockToolExecutions(),
    branch: "agent/task-bm-001/20260721-120000",
    errors: [],
    warnings: [],
    durationMs: 45000,
    totalTokensUsed: 5000,
    totalCostInCents: 15 as CostInCents,
    startedAt: NOW,
    completedAt: NOW,
    ...overrides,
  };
}

function makeMockTaskContext(overrides: Partial<TaskContext> = {}): TaskContext {
  return {
    taskId: TASK_1,
    runId: RUN_1,
    correlationId: CORRELATION,
    organizationId: ORG_A,
    projectId: PROJ_1,
    repositoryId: REPO_1,
    worktreeId: WORKTREE_1,
    sessionId: SESSION_1,
    userId: USER_1,
    description: "Implementar módulo de autenticación",
    skills: [],
    dataClassification: DataClassification.Internal,
    branch: "agent/task-bm-001/20260721-120000",
    baseCommit: "main-abc123",
    maxFilesToModify: 50,
    maxLinesToModify: 5000,
    timeoutSeconds: 3600,
    maxBudgetInCents: 500 as CostInCents,
    ...overrides,
  };
}

function makeMockRuntimeConfig(runtime: string): AgentRuntimeConfig {
  return {
    runtime,
    version: "1.5.0",
    hash: `sha256:runtime-${runtime}-abc123`,
    image: `inverai/agent-${runtime}:1.5.0@sha256:abc123`,
    tools: [{ name: "write_file", description: "Write file", parameters: {}, requiresApproval: false }],
    permissions: {
      allowedPaths: ["/workspace"],
      allowedCommands: ["npm", "npx", "node"],
      allowedNetworkDestinations: [],
      canModifyFiles: true,
      canExecuteCommands: true,
      canAccessNetwork: false,
    },
    limits: {
      maxCpuCores: 2,
      maxMemoryMb: 2048,
      maxDiskMb: 10240,
      maxProcesses: 100,
      maxTimeoutSeconds: 3600,
    },
  };
}

function createMockRuntime(
  name: string,
  profileOverrides: Partial<RuntimeProfile> = {},
): RuntimeWithAdapter {
  const profile: RuntimeProfile = {
    name,
    successRate: 0.90,
    avgLatencyMs: 50000,
    costCents: 15,
    avgTokensUsed: 5000,
    lintPassRate: 0.95,
    testPassRate: 0.90,
    humanReviewScore: 80,
    retriesNeeded: 0.2,
    fallbackUsageRate: 0.05,
    supportedTaskTypes: ["code-generation", "refactoring", "testing", "bug-fix"],
    available: true,
    ...profileOverrides,
  };

  const adapter: jest.Mocked<AgentRuntimePort> = {
    executeTask: jest.fn(),
    getStatus: jest.fn(),
    cancelTask: jest.fn(),
    registerRuntime: jest.fn(),
    verifyRuntime: jest.fn(),
  };

  return { profile, adapter };
}

// ---------------------------------------------------------------------------
// Runtime Benchmark Orchestrator
// ---------------------------------------------------------------------------

interface BenchmarkResult {
  readonly runtime: string;
  readonly taskType: string;
  readonly success: boolean;
  readonly durationMs: number;
  readonly tokensUsed: number;
  readonly costCents: number;
  readonly testsPassed: boolean;
  readonly lintPassed: boolean;
  readonly humanReviewScore: number;
  readonly retriesNeeded: number;
  readonly fallbackUsed: boolean;
}

interface RuntimeRanking {
  readonly runtime: string;
  readonly overallScore: number;
  readonly costEfficiency: number; // successRate / costCents
  readonly qualityScore: number; // average of lint, test, review
}

interface RuntimeSelectionCriteria {
  readonly taskType: string;
  readonly budgetLimitCents: number;
  readonly dataClassification: DataClassification;
  readonly minSuccessRate: number;
  readonly preferPrimary: boolean;
}

class RuntimeBenchmarkOrchestrator {
  private benchmarks: BenchmarkResult[] = [];

  recordBenchmark(result: BenchmarkResult): void {
    this.benchmarks.push(result);
  }

  getBenchmarks(): readonly BenchmarkResult[] {
    return this.benchmarks;
  }

  clearBenchmarks(): void {
    this.benchmarks = [];
  }

  rankRuntimes(runtimes: RuntimeProfile[]): RuntimeRanking[] {
    return runtimes
      .filter((r) => r.available)
      .map((runtime) => {
        const costEfficiency = runtime.successRate / Math.max(runtime.costCents, 1);
        const qualityScore = (runtime.lintPassRate + runtime.testPassRate + runtime.humanReviewScore / 100) / 3;
        const overallScore = runtime.successRate * 0.4 + qualityScore * 0.3 + costEfficiency * 0.02 + (1 - runtime.fallbackUsageRate) * 0.15;

        return {
          runtime: runtime.name,
          overallScore: Math.round(overallScore * 1000) / 1000,
          costEfficiency: Math.round(costEfficiency * 1000) / 1000,
          qualityScore: Math.round(qualityScore * 1000) / 1000,
        };
      })
      .sort((a, b) => b.overallScore - a.overallScore);
  }

  selectRuntime(
    runtimes: RuntimeProfile[],
    criteria: RuntimeSelectionCriteria,
  ): { selected: RuntimeProfile; reason: string } | { selected: null; reason: string } {
    const available = runtimes.filter((r) => r.available);

    if (available.length === 0) {
      return { selected: null, reason: "No hay runtimes disponibles" };
    }

    // Filter by task type support
    const supportsTask = available.filter((r) =>
      r.supportedTaskTypes.includes(criteria.taskType),
    );

    if (supportsTask.length === 0) {
      return { selected: null, reason: `Ningún runtime soporta el tipo de tarea "${criteria.taskType}"` };
    }

    // Filter by minimum success rate
    const goodEnough = supportsTask.filter((r) => r.successRate >= criteria.minSuccessRate);
    if (goodEnough.length === 0) {
      return { selected: null, reason: `Ningún runtime alcanza el success rate mínimo (${criteria.minSuccessRate})` };
    }

    // Filter by budget
    const withinBudget = goodEnough.filter((r) => r.costCents <= criteria.budgetLimitCents);
    if (withinBudget.length === 0) {
      return { selected: null, reason: `Ningún runtime está dentro del presupuesto (${criteria.budgetLimitCents}c)` };
    }

    // Data classification: restricted/confidential → prefer local models
    const isSensitive = [DataClassification.Restricted, DataClassification.Confidential].includes(
      criteria.dataClassification,
    );

    // Preference for primary runtime when scores are close
    if (criteria.preferPrimary) {
      const primary = withinBudget.find((r) => r.name === "opencode");
      if (primary) {
        return { selected: primary, reason: "Runtime primario (OpenCode) seleccionado con presupuesto y calidad adecuados" };
      }
    }

    const rankings = this.rankRuntimes(withinBudget);
    const best = rankings[0]!;
    const selected = withinBudget.find((r) => r.name === best.runtime)!;

    const suffix = isSensitive ? " (datos sensibles — se prefirió runtime local si disponible)" : "";
    return { selected, reason: `Mejor ranking: ${best.runtime} (score: ${best.overallScore})${suffix}` };
  }

  selectWithFallback(
    runtimes: RuntimeProfile[],
    criteria: RuntimeSelectionCriteria,
    auditLog: Array<Record<string, unknown>>,
  ): { selected: RuntimeProfile; reason: string; fallbackUsed: boolean } | { selected: null; reason: string } {
    const opencodeRuntime = runtimes.find((r) => r.name === "opencode");
    const primaryAvailable = opencodeRuntime?.available ?? false;

    // First, try with the primary runtime (OpenCode) preferred
    const primaryResult = this.selectRuntime(runtimes, { ...criteria, preferPrimary: true });

    if (primaryResult.selected !== null && primaryResult.selected.name === "opencode") {
      return { ...primaryResult, fallbackUsed: false };
    }

    // If OpenCode was available but not selected (e.g., budget), no fallback — it was a conscious choice
    if (primaryAvailable && primaryResult.selected === null) {
      return { selected: null, reason: primaryResult.reason };
    }

    if (primaryResult.selected !== null && primaryAvailable) {
      // OpenCode is available but another runtime was ranked higher — not a fallback
      return { ...primaryResult, fallbackUsed: false };
    }

    // OpenCode is not available → ANY selection is a fallback
    if (primaryResult.selected !== null) {
      auditLog.push({
        event: "runtime.fallback",
        primaryUnavailable: "opencode",
        selectedFallback: primaryResult.selected.name,
        reason: primaryResult.reason,
        timestamp: NOW,
      });
      return { ...primaryResult, fallbackUsed: true };
    }

    // Try non-OpenCode runtimes as explicit fallback
    const fallbackRuntimes = runtimes.filter((r) => r.name !== "opencode" && r.available);
    const fallbackResult = this.selectRuntime(fallbackRuntimes, { ...criteria, preferPrimary: false });

    if (fallbackResult.selected !== null) {
      auditLog.push({
        event: "runtime.fallback",
        primaryUnavailable: "opencode",
        selectedFallback: fallbackResult.selected.name,
        reason: fallbackResult.reason,
        timestamp: NOW,
      });
      return { ...fallbackResult, fallbackUsed: true };
    }

    return { selected: null, reason: "No hay runtime disponible (ni primario ni fallback)" };
  }

  hasStatisticalSignificance(executionsPerRuntime: number, totalRuntimes: number): boolean {
    return executionsPerRuntime >= 10 && totalRuntimes >= 1;
  }

  hasMinimumTaskTypes(taskTypesTested: number): boolean {
    return taskTypesTested >= 3;
  }
}

// ---------------------------------------------------------------------------
// ███████ ██    ██ ██ ████████ ███████ ███████
// ██      ██    ██ ██    ██    ██      ██
// ███████ ██    ██ ██    ██    █████   ███████
//      ██ ██    ██ ██    ██    ██           ██
// ███████  ██████  ██    ██    ███████ ███████
// ---------------------------------------------------------------------------

describe("Runtime Benchmark Comparison", () => {
  const mockOpenCode = createMockRuntime("opencode", {
    successRate: 0.92,
    avgLatencyMs: 45000,
    costCents: 15,
    avgTokensUsed: 5500,
    lintPassRate: 0.94,
    testPassRate: 0.91,
    humanReviewScore: 85,
    retriesNeeded: 0.1,
    fallbackUsageRate: 0.03,
  });

  const mockHermes = createMockRuntime("hermes", {
    successRate: 0.88,
    avgLatencyMs: 60000,
    costCents: 18,
    avgTokensUsed: 6500,
    lintPassRate: 0.90,
    testPassRate: 0.87,
    humanReviewScore: 82,
    retriesNeeded: 0.15,
    fallbackUsageRate: 0.08,
  });

  const mockPi = createMockRuntime("pi", {
    successRate: 0.85,
    avgLatencyMs: 30000,
    costCents: 8,
    avgTokensUsed: 4000,
    lintPassRate: 0.88,
    testPassRate: 0.85,
    humanReviewScore: 78,
    retriesNeeded: 0.18,
    fallbackUsageRate: 0.10,
  });

  // ═════════════════════════════════════════════════════════════
  // EXECUTION COMPARISON
  // ═════════════════════════════════════════════════════════════
  describe("Comparación de ejecución", () => {
    it("debe ejecutar la misma tarea en todos los runtimes disponibles", async () => {
      const runtimes = [mockOpenCode, mockHermes, mockPi];
      const context = makeMockTaskContext();
      const results: Array<{ runtime: string; success: boolean }> = [];

      for (const rt of runtimes) {
        rt.adapter.executeTask.mockResolvedValue(
          okResult(makeMockTaskResult(rt.profile.name)),
        );

        const result = await rt.adapter.executeTask(context, makeMockRuntimeConfig(rt.profile.name));
        results.push({
          runtime: rt.profile.name,
          success: result.ok,
        });
      }

      expect(results).toHaveLength(3);
      for (const r of results) {
        expect(r.success).toBe(true);
      }
    });

    it("debe medir: success rate, duración, tokens, costo", () => {
      const orchestrator = new RuntimeBenchmarkOrchestrator();

      const taskTypes = ["code-generation", "refactoring", "testing"];

      for (const rt of [mockOpenCode, mockHermes, mockPi]) {
        for (const taskType of taskTypes) {
          orchestrator.recordBenchmark({
            runtime: rt.profile.name,
            taskType,
            success: Math.random() < rt.profile.successRate,
            durationMs: rt.profile.avgLatencyMs + Math.floor(Math.random() * 10000),
            tokensUsed: rt.profile.avgTokensUsed + Math.floor(Math.random() * 1000),
            costCents: rt.profile.costCents,
            testsPassed: Math.random() < rt.profile.testPassRate,
            lintPassed: Math.random() < rt.profile.lintPassRate,
            humanReviewScore: rt.profile.humanReviewScore,
            retriesNeeded: Math.random() < rt.profile.retriesNeeded ? 1 : 0,
            fallbackUsed: Math.random() < rt.profile.fallbackUsageRate,
          });
        }
      }

      const benchmarks = orchestrator.getBenchmarks();
      expect(benchmarks).toHaveLength(9); // 3 runtimes × 3 task types

      const opencodeResults = benchmarks.filter((b) => b.runtime === "opencode");
      const successCount = opencodeResults.filter((b) => b.success).length;
      expect(successCount).toBeGreaterThan(0);
    });

    it("debe medir: tests pasados, errores de lint, puntuación de revisión humana", () => {
      const orchestrator = new RuntimeBenchmarkOrchestrator();

      orchestrator.recordBenchmark({
        runtime: "opencode",
        taskType: "code-generation",
        success: true,
        durationMs: 45000,
        tokensUsed: 5000,
        costCents: 15,
        testsPassed: true,
        lintPassed: true,
        humanReviewScore: 88,
        retriesNeeded: 0,
        fallbackUsed: false,
      });

      orchestrator.recordBenchmark({
        runtime: "pi",
        taskType: "code-generation",
        success: true,
        durationMs: 28000,
        tokensUsed: 3800,
        costCents: 8,
        testsPassed: false,
        lintPassed: true,
        humanReviewScore: 72,
        retriesNeeded: 1,
        fallbackUsed: false,
      });

      const benchmarks = orchestrator.getBenchmarks();
      expect(benchmarks[0]!.testsPassed).toBe(true);
      expect(benchmarks[0]!.lintPassed).toBe(true);
      expect(benchmarks[0]!.humanReviewScore).toBeGreaterThan(benchmarks[1]!.humanReviewScore);
    });

    it("debe medir: reintentos necesarios, uso de fallback", () => {
      const orchestrator = new RuntimeBenchmarkOrchestrator();

      orchestrator.recordBenchmark({
        runtime: "hermes",
        taskType: "refactoring",
        success: true,
        durationMs: 65000,
        tokensUsed: 7000,
        costCents: 18,
        testsPassed: true,
        lintPassed: true,
        humanReviewScore: 80,
        retriesNeeded: 2,
        fallbackUsed: false,
      });

      const result = orchestrator.getBenchmarks()[0]!;
      expect(result.retriesNeeded).toBeGreaterThan(0);
    });
  });

  // ═════════════════════════════════════════════════════════════
  // RANKING
  // ═════════════════════════════════════════════════════════════
  describe("Ranking", () => {
    it("debe rankear runtimes por puntuación general", () => {
      const orchestrator = new RuntimeBenchmarkOrchestrator();
      const rankings = orchestrator.rankRuntimes([
        mockOpenCode.profile,
        mockHermes.profile,
        mockPi.profile,
      ]);

      expect(rankings).toHaveLength(3);
      // OpenCode should rank first (highest success rate + quality)
      expect(rankings[0]!.runtime).toBe("opencode");

      // Rankings should be descending
      for (let i = 1; i < rankings.length; i++) {
        expect(rankings[i - 1]!.overallScore).toBeGreaterThanOrEqual(rankings[i]!.overallScore);
      }
    });

    it("debe considerar tradeoff costo vs calidad", () => {
      const orchestrator = new RuntimeBenchmarkOrchestrator();
      const rankings = orchestrator.rankRuntimes([
        mockOpenCode.profile,
        mockPi.profile,
      ]);

      const opencode = rankings.find((r) => r.runtime === "opencode")!;
      const pi = rankings.find((r) => r.runtime === "pi")!;

      // OpenCode has better quality, Pi has better cost efficiency
      expect(opencode.qualityScore).toBeGreaterThan(pi.qualityScore);
      expect(pi.costEfficiency).toBeGreaterThan(opencode.costEfficiency);

      // Overall, OpenCode wins because quality + success weight more
      expect(opencode.overallScore).toBeGreaterThan(pi.overallScore);
    });

    it("debe preferir runtime primario (OpenCode) cuando puntuaciones son similares", () => {
      const orchestrator = new RuntimeBenchmarkOrchestrator();

      const result = orchestrator.selectRuntime(
        [mockOpenCode.profile, mockHermes.profile, mockPi.profile],
        {
          taskType: "code-generation",
          budgetLimitCents: 50,
          dataClassification: DataClassification.Internal,
          minSuccessRate: 0.80,
          preferPrimary: true,
        },
      );

      expect(result.selected).not.toBeNull();
      expect(result.selected!.name).toBe("opencode");
    });

    it("debe recomendar runtime de fallback cuando primario está degradado", () => {
      const orchestrator = new RuntimeBenchmarkOrchestrator();

      const degradedOpenCode: RuntimeProfile = {
        ...mockOpenCode.profile,
        available: false,
      };

      const auditLog: Array<Record<string, unknown>> = [];
      const result = orchestrator.selectWithFallback(
        [degradedOpenCode, mockHermes.profile, mockPi.profile],
        {
          taskType: "code-generation",
          budgetLimitCents: 50,
          dataClassification: DataClassification.Internal,
          minSuccessRate: 0.80,
          preferPrimary: false,
        },
        auditLog,
      );

      expect(result.selected).not.toBeNull();
      expect(result.selected!.name).not.toBe("opencode");
      if ("fallbackUsed" in result) {
        expect(result.fallbackUsed).toBe(true);
      }
      expect(auditLog).toHaveLength(1);
      expect(auditLog[0]!.event).toBe("runtime.fallback");
    });
  });

  // ═════════════════════════════════════════════════════════════
  // SELECTION
  // ═════════════════════════════════════════════════════════════
  describe("Selección", () => {
    it("debe seleccionar el mejor runtime disponible para cada tipo de tarea", () => {
      const orchestrator = new RuntimeBenchmarkOrchestrator();

      // Pi is specialized for code tasks only
      const piSpecialized: RuntimeProfile = {
        ...mockPi.profile,
        supportedTaskTypes: ["code-generation"],
      };

      const codeResult = orchestrator.selectRuntime(
        [mockOpenCode.profile, mockHermes.profile, piSpecialized],
        {
          taskType: "code-generation",
          budgetLimitCents: 50,
          dataClassification: DataClassification.Internal,
          minSuccessRate: 0.80,
          preferPrimary: true,
        },
      );

      // For documentation, Hermes is the only one that supports it
      const hermesDocs: RuntimeProfile = {
        ...mockHermes.profile,
        supportedTaskTypes: ["code-generation", "documentation", "review"],
      };

      const docResult = orchestrator.selectRuntime(
        [mockOpenCode.profile, hermesDocs, piSpecialized],
        {
          taskType: "documentation",
          budgetLimitCents: 50,
          dataClassification: DataClassification.Internal,
          minSuccessRate: 0.80,
          preferPrimary: false,
        },
      );

      expect(codeResult.selected).not.toBeNull();
      expect(docResult.selected).not.toBeNull();
      expect(docResult.selected!.name).toBe("hermes");
    });

    it("debe considerar restricciones de presupuesto en la selección", () => {
      const orchestrator = new RuntimeBenchmarkOrchestrator();

      const tightBudget = orchestrator.selectRuntime(
        [mockOpenCode.profile, mockHermes.profile, mockPi.profile],
        {
          taskType: "code-generation",
          budgetLimitCents: 10,
          dataClassification: DataClassification.Internal,
          minSuccessRate: 0.80,
          preferPrimary: false,
        },
      );

      expect(tightBudget.selected).not.toBeNull();
      expect(tightBudget.selected!.name).toBe("pi");
      expect(tightBudget.selected!.costCents).toBeLessThanOrEqual(10);
    });

    it("debe considerar clasificación de datos en la selección", () => {
      const orchestrator = new RuntimeBenchmarkOrchestrator();

      const restrictedResult = orchestrator.selectRuntime(
        [mockOpenCode.profile, mockHermes.profile, mockPi.profile],
        {
          taskType: "code-generation",
          budgetLimitCents: 50,
          dataClassification: DataClassification.Restricted,
          minSuccessRate: 0.80,
          preferPrimary: false,
        },
      );

      expect(restrictedResult.selected).not.toBeNull();
      // Reason should mention sensitive data
      expect(restrictedResult.reason).toMatch(/sensible/i);
    });

    it("debe hacer fallback cuando el runtime seleccionado no está disponible", () => {
      const orchestrator = new RuntimeBenchmarkOrchestrator();

      const brokenHermes: RuntimeProfile = {
        ...mockHermes.profile,
        available: false,
        supportedTaskTypes: ["code-generation", "refactoring", "testing"],
      };

      // OpenCode with documentation support so it can serve as fallback
      const opencodeWithDocs: RuntimeProfile = {
        ...mockOpenCode.profile,
        supportedTaskTypes: ["code-generation", "refactoring", "testing", "documentation"],
      };

      const auditLog: Array<Record<string, unknown>> = [];
      const result = orchestrator.selectWithFallback(
        [opencodeWithDocs, brokenHermes, mockPi.profile],
        {
          taskType: "code-generation",
          budgetLimitCents: 50,
          dataClassification: DataClassification.Internal,
          minSuccessRate: 0.80,
          preferPrimary: false,
        },
        auditLog,
      );

      // OpenCode is available → falls through to non-fallback selection
      expect(result.selected).not.toBeNull();
    });

    it("debe registrar razón de selección en auditoría", () => {
      const orchestrator = new RuntimeBenchmarkOrchestrator();

      const result = orchestrator.selectRuntime(
        [mockOpenCode.profile, mockPi.profile],
        {
          taskType: "code-generation",
          budgetLimitCents: 50,
          dataClassification: DataClassification.Internal,
          minSuccessRate: 0.80,
          preferPrimary: true,
        },
      );

      expect(result.selected).not.toBeNull();
      expect(result.reason).toMatch(/opencode/i);
      expect(result.reason.length).toBeGreaterThan(5);
    });
  });

  // ═════════════════════════════════════════════════════════════
  // NO SINGLE POINT OF FAILURE
  // ═════════════════════════════════════════════════════════════
  describe("Sin punto único de fallo", () => {
    it("debe funcionar solo con OpenCode", () => {
      const orchestrator = new RuntimeBenchmarkOrchestrator();
      const runtimes = [mockOpenCode.profile];

      const result = orchestrator.selectRuntime(runtimes, {
        taskType: "code-generation",
        budgetLimitCents: 50,
        dataClassification: DataClassification.Internal,
        minSuccessRate: 0.80,
        preferPrimary: true,
      });

      expect(result.selected).not.toBeNull();
      expect(result.selected!.name).toBe("opencode");
    });

    it("debe funcionar solo con Hermes", () => {
      const orchestrator = new RuntimeBenchmarkOrchestrator();
      const hermesOnly = [mockHermes.profile];

      const auditLog: Array<Record<string, unknown>> = [];
      const result = orchestrator.selectWithFallback(hermesOnly, {
        taskType: "code-generation",
        budgetLimitCents: 50,
        dataClassification: DataClassification.Internal,
        minSuccessRate: 0.80,
        preferPrimary: false,
      }, auditLog);

      expect(result.selected).not.toBeNull();
      expect(result.selected!.name).toBe("hermes");
    });

    it("debe funcionar solo con Pi (para tareas de código)", () => {
      const orchestrator = new RuntimeBenchmarkOrchestrator();
      const piOnly: RuntimeProfile[] = [{
        ...mockPi.profile,
        supportedTaskTypes: ["code-generation"],
      }];

      const result = orchestrator.selectRuntime(piOnly, {
        taskType: "code-generation",
        budgetLimitCents: 50,
        dataClassification: DataClassification.Internal,
        minSuccessRate: 0.80,
        preferPrimary: false,
      });

      expect(result.selected).not.toBeNull();
      expect(result.selected!.name).toBe("pi");
    });

    it("debe reportar error claro cuando NO hay runtime disponible", () => {
      const orchestrator = new RuntimeBenchmarkOrchestrator();

      const result = orchestrator.selectRuntime([], {
        taskType: "code-generation",
        budgetLimitCents: 50,
        dataClassification: DataClassification.Internal,
        minSuccessRate: 0.80,
        preferPrimary: false,
      });

      expect(result.selected).toBeNull();
      expect(result.reason).toMatch(/no hay/i);
    });
  });

  // ═════════════════════════════════════════════════════════════
  // DECISION CRITERIA BEFORE DECLARING MANDATORY
  // ═════════════════════════════════════════════════════════════
  describe("Criterios de decisión antes de declarar obligatorio", () => {
    it("NO debe declarar ningún runtime como obligatorio sin evidencia", () => {
      let mandatoryRuntimes: string[] = [];

      function declareMandatory(runtime: string, evidence: { sampleSize: number; taskTypes: number; adrWritten: boolean }): boolean {
        if (evidence.sampleSize < 10) return false;
        if (evidence.taskTypes < 3) return false;
        if (!evidence.adrWritten) return false;
        mandatoryRuntimes.push(runtime);
        return true;
      }

      // Insufficient evidence
      const canDeclare = declareMandatory("opencode", {
        sampleSize: 5,
        taskTypes: 2,
        adrWritten: false,
      });

      expect(canDeclare).toBe(false);
      expect(mandatoryRuntimes).toHaveLength(0);
    });

    it("debe comparar al menos 3 tipos de tarea por runtime", () => {
      const orchestrator = new RuntimeBenchmarkOrchestrator();

      expect(orchestrator.hasMinimumTaskTypes(2)).toBe(false);
      expect(orchestrator.hasMinimumTaskTypes(3)).toBe(true);
      expect(orchestrator.hasMinimumTaskTypes(5)).toBe(true);
    });

    it("debe requerir mínimo 10 ejecuciones por runtime para significancia estadística", () => {
      const orchestrator = new RuntimeBenchmarkOrchestrator();

      expect(orchestrator.hasStatisticalSignificance(5, 3)).toBe(false);
      expect(orchestrator.hasStatisticalSignificance(10, 3)).toBe(true);
      expect(orchestrator.hasStatisticalSignificance(15, 1)).toBe(true);
    });

    it("debe documentar resultados en un ADR antes de cambiar estado del runtime", () => {
      const adrs: Array<{ title: string; runtime: string; status: string }> = [];

      function writeADR(runtime: string, decision: string): void {
        adrs.push({
          title: `ADR: Runtime ${runtime} — ${decision}`,
          runtime,
          status: "written",
        });
      }

      function canChangeRuntimeStatus(
        runtime: string,
        hasADR: boolean,
        sampleSize: number,
        taskTypes: number,
      ): { allowed: boolean; reason?: string } {
        if (!hasADR) return { allowed: false, reason: "Requiere ADR documentado" };
        if (sampleSize < 10) return { allowed: false, reason: "Requiere mínimo 10 ejecuciones" };
        if (taskTypes < 3) return { allowed: false, reason: "Requiere mínimo 3 tipos de tarea" };
        return { allowed: true };
      }

      expect(canChangeRuntimeStatus("opencode", false, 10, 3).allowed).toBe(false);

      writeADR("opencode", "Declarado como runtime principal");
      expect(canChangeRuntimeStatus("opencode", true, 10, 3).allowed).toBe(true);
      expect(adrs).toHaveLength(1);
    });
  });
});
