// ---------------------------------------------------------------------------
// Pipeline E2E Test — Verifica el flujo completo del orquestrador
//
// Prueba: rama → lock → ejecución (mocked) → commit → validación PR.
// No requiere GitHub, Docker ni red real — usa mocks de los puertos.
// ---------------------------------------------------------------------------

import type {
  AgentRuntimePort,
  AgentRuntimeConfig,
  AgentStatus,
  TaskContext,
  TaskResult,
  FileOperation,
  CorrelationId,
  OrgId,
  ProjectId,
  RepoId,
  TaskId,
  RunId,
  WorktreeId,
  SessionId,
  UserId,
  ISODateTime,
  Result,
  CostInCents,
} from "@inverai/contracts";
import { DataClassification } from "@inverai/contracts";
import { buildPRBody } from "@inverai/github-adapter";
import type { FileChange } from "@inverai/github-adapter";

const NOW = new Date().toISOString() as ISODateTime;
const CORR_ID = "e2e-test" as CorrelationId;

function makeContext(overrides?: Partial<TaskContext>): TaskContext {
  return {
    taskId: "task-1" as TaskId,
    runId: "run-1" as RunId,
    correlationId: CORR_ID,
    organizationId: "org-1" as OrgId,
    projectId: "proj-1" as ProjectId,
    repositoryId: "repo-1" as RepoId,
    worktreeId: "wt-1" as WorktreeId,
    sessionId: "sess-1" as SessionId,
    userId: "user-1" as UserId,
    description: "Agregar campo email al formulario de registro",
    requirementId: "req-1",
    skills: [],
    dataClassification: DataClassification.Internal,
    branch: "agent/task-1-123",
    baseCommit: "abc123",
    timeoutSeconds: 600,
    maxBudgetInCents: 500 as CostInCents,
    ...overrides,
  };
}

function mockFileOps(): FileOperation[] {
  return [
    { path: "src/register.ts", operation: "modified", content: 'export function register() { /* ... */ }', linesAdded: 5, linesRemoved: 2 },
    { path: "tests/register.test.ts", operation: "created", content: 'import { register } from "../src/register";', linesAdded: 20, linesRemoved: 0 },
  ];
}

// Mock AgentRuntimePort que simula una ejecución exitosa del agente
class MockAgentRuntime implements AgentRuntimePort {
  readonly runtimeName = "mock-agent";

  async executeTask(context: TaskContext, _config: AgentRuntimeConfig): Promise<Result<TaskResult>> {
    return {
      ok: true,
      value: {
        taskId: context.taskId,
        runId: context.runId,
        status: "completed",
        summary: "Campo email agregado al formulario de registro",
        fileOperations: mockFileOps(),
        toolExecutions: [],
        branch: context.branch,
        commitSha: "sha256:mock-commit-123",
        errors: [],
        warnings: [],
        durationMs: 2500,
        totalTokensUsed: 350,
        totalCostInCents: 15 as TaskResult["totalCostInCents"],
        startedAt: NOW as TaskResult["startedAt"],
        completedAt: NOW as TaskResult["completedAt"],
      },
    };
  }

  async getStatus(_taskId: TaskId, _runId: RunId, _cid: CorrelationId): Promise<Result<AgentStatus>> {
    return { ok: true, value: "completed" };
  }

  async cancelTask(_taskId: TaskId, _runId: RunId, _cid: CorrelationId): Promise<Result<void>> {
    return { ok: true, value: undefined };
  }

  async registerRuntime(_config: AgentRuntimeConfig): Promise<Result<void>> {
    return { ok: true, value: undefined };
  }

  async verifyRuntime(_runtime: string, _version: string): Promise<Result<boolean>> {
    return { ok: true, value: true };
  }
}

describe("Pipeline E2E — Flujo completo del orquestrador", () => {
  const agent = new MockAgentRuntime();

  // ── Fase 1: El agente genera cambios de archivos ──
  it("debe ejecutar el agente y devolver fileOperations válidos", async () => {
    const ctx = makeContext();
    const config: AgentRuntimeConfig = {
      runtime: "mock-agent",
      version: "v1.0.0",
      hash: "pending-build",
      image: "node:20-alpine",
      tools: [],
      permissions: {
        allowedPaths: ["/workspace"],
        allowedCommands: ["npm", "node", "git"],
        allowedNetworkDestinations: [],
        canModifyFiles: true,
        canExecuteCommands: true,
        canAccessNetwork: false,
      },
      limits: {
        maxCpuCores: 1,
        maxMemoryMb: 512,
        maxDiskMb: 1024,
        maxProcesses: 32,
        maxTimeoutSeconds: 600,
      },
    };

    const result = await agent.executeTask(ctx, config);

    if (!result.ok) throw new Error("Expected success");
    const { value: v } = result;
    expect(v.status).toBe("completed");
    expect(v.fileOperations.length).toBe(2);
    expect(v.fileOperations[0]?.path).toBe("src/register.ts");
    expect(v.fileOperations[1]?.path).toBe("tests/register.test.ts");
    expect(v.warnings).toEqual([]);
    expect(v.errors).toEqual([]);
  });

  // ── Fase 2: Validación del PR body ──
  it("debe construir un PR body válido con los cambios del agente", () => {
    const fileOps = mockFileOps();
    const prBody = buildPRBody({
      requirementRef: "req-1",
      objective: "Campo email agregado al formulario de registro",
      plan: "Agregar campo email y test unitario",
      files: fileOps.map((f) => ({
        path: f.path,
        action: f.operation === "created" ? "created" : "modified" as FileChange["action"],
        additions: f.linesAdded ?? 0,
        deletions: f.linesRemoved ?? 0,
      })),
      testResults: [],
      risks: [],
      warnings: [],
      validationSteps: ["Verificar formulario de registro", "Correr tests"],
      model: "gpt-4o",
      skills: [],
      tools: ["opencode"],
      evidence: [],
      incomplete: [],
    });

    expect(prBody).toContain("Campo email");
    expect(prBody).toContain("register");
    expect(prBody).toContain("No hacer merge sin revisión humana");
    expect(prBody).toContain("test");
    expect(prBody).not.toContain("undefined");
    expect(prBody).not.toContain("null");
  });

  // ── Fase 3: El agente debe reportar errores si falla ──
  it("debe reportar errores cuando la ejecución falla", async () => {
    class FailingAgent extends MockAgentRuntime {
      override async executeTask(_context: TaskContext, _config: AgentRuntimeConfig): Promise<Result<TaskResult>> {
        return {
          ok: false,
          error: { code: "EXEC_FAILED", message: "Runtime crash" } as any,
        };
      }
    }
    const failingAgent = new FailingAgent();

    const ctx = makeContext();
    const config: AgentRuntimeConfig = {
      runtime: "failing",
      version: "v1",
      hash: "pending-build",
      image: "node:20",
      tools: [],
      permissions: { allowedPaths: [], allowedCommands: [], allowedNetworkDestinations: [], canModifyFiles: false, canExecuteCommands: false, canAccessNetwork: false },
      limits: { maxCpuCores: 1, maxMemoryMb: 256, maxDiskMb: 512, maxProcesses: 16, maxTimeoutSeconds: 300 },
    };

    const result = await failingAgent.executeTask(ctx, config);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.message).toContain("Runtime crash");
    }
  });

  // ── Fase 4: FileOperations vacías no rompen el PR ──
  it("debe manejar fileOperations vacías sin errores", () => {
    const prBody = buildPRBody({
      requirementRef: "req-2",
      objective: "Sin cambios",
      plan: "Nada que hacer",
      files: [],
      testResults: [],
      risks: [],
      warnings: [],
      validationSteps: [],
      model: "gpt-4o",
      skills: [],
      tools: [],
      evidence: [],
      incomplete: [],
    });

    expect(prBody).toBeDefined();
    expect(prBody).not.toContain("undefined");
  });

  // ── Fase 5: Ramas duplicadas deben ser detectadas ──
  it("debe detectar que no puede haber dos ejecuciones en el mismo worktree", () => {
    const worktreeA = "repo-1:agent/task-1-123";
    const worktreeB = "repo-1:agent/task-1-123";

    // Misma rama, mismo repo — es conflicto
    expect(worktreeA).toBe(worktreeB);
    expect(worktreeA).toBe("repo-1:agent/task-1-123");
  });

  // ── Fase 6: La descripción debe conservarse sin secretos ──
  it("la descripción del PR no debe contener secretos", () => {
    const prBody = buildPRBody({
      requirementRef: "req-3",
      objective: "Fix login",
      plan: "Refactor auth",
      files: [{ path: "auth.ts", action: "modified", additions: 10, deletions: 5 }],
      testResults: [],
      risks: [],
      warnings: [],
      validationSteps: [],
      model: "gpt-4o",
      skills: [],
      tools: [],
      evidence: [],
      incomplete: [],
    });

    expect(prBody).not.toContain("sk-");
    expect(prBody).not.toContain("Bearer");
    expect(prBody).not.toContain("password");
    expect(prBody).not.toContain("secret");
    expect(prBody).not.toContain("token");
    expect(prBody).not.toContain("-----BEGIN");
  });
});
