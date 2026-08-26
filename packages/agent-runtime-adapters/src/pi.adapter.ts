import type {
  AgentRuntimeConfig,
  AgentStatus,
  AgentStepLog,
  CorrelationId,
  RunId,
  TaskContext,
  TaskId,
  TaskResult,
  Result,
} from "@inverai/contracts";
import { AppError } from "@inverai/contracts";
import { BaseRuntimeAdapter } from "./base-runtime.adapter";

function piBaseUrl(): string {
  return process.env["PI_WORKER_URL"] ?? "http://pi-worker:9090";
}

function toAppError(code: string, message: string, error?: unknown): AppError {
  return new AppError(code, message, error instanceof Error ? error.message : undefined);
}

const activeWorktrees = new Set<string>();

export class PiAdapter extends BaseRuntimeAdapter {
  constructor() {
    super("pi");
  }

  async executeTask(
    context: TaskContext,
    config: AgentRuntimeConfig,
  ): Promise<Result<TaskResult>> {
    const lockKey = `${context.repositoryId}:${context.worktreeId}`;

    if (activeWorktrees.has(lockKey)) {
      return {
        ok: false,
        error: new AppError(
          "WORKTREE_LOCKED",
          `Worktree ${context.worktreeId} on repository ${context.repositoryId} is already locked. ` +
            `Only ONE writer per worktree is allowed. Task: ${context.taskId}`,
        ),
      };
    }

    activeWorktrees.add(lockKey);

    try {
      return await this.doExecute(context, config);
    } finally {
      activeWorktrees.delete(lockKey);
    }
  }

  private async doExecute(
    context: TaskContext,
    config: AgentRuntimeConfig,
  ): Promise<Result<TaskResult>> {
    try {
      const url = `${piBaseUrl()}/execute`;

      const payload = {
        context: {
          taskId: context.taskId,
          runId: context.runId,
          correlationId: context.correlationId,
          organizationId: context.organizationId,
          projectId: context.projectId,
          repositoryId: context.repositoryId,
          worktreeId: context.worktreeId,
          sessionId: context.sessionId,
          userId: context.userId,
          description: context.description,
          requirementId: context.requirementId,
          skills: context.skills,
          dataClassification: context.dataClassification,
          branch: context.branch,
          baseCommit: context.baseCommit,
          maxFilesToModify: context.maxFilesToModify,
          maxLinesToModify: context.maxLinesToModify,
          timeoutSeconds: context.timeoutSeconds,
          maxBudgetInCents: context.maxBudgetInCents,
          environmentVariables: context.environmentVariables,
        },
        config: {
          runtime: config.runtime,
          version: config.version,
          hash: config.hash,
          image: config.image,
          tools: config.tools,
          permissions: config.permissions,
          limits: config.limits,
        },
      };

      const controller = new AbortController();
      const timeout = setTimeout(
        () => controller.abort(),
        (context.timeoutSeconds + 30) * 1000,
      );

      let response: Response;
      try {
        response = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeout);
      }

      if (!response.ok) {
        const text = await response.text().catch(() => "unknown error");
        return {
          ok: false,
          error: toAppError(
            "PI_EXECUTE_FAILED",
            `Pi worker returned ${response.status} ${response.statusText}: ${text}`,
          ),
        };
      }

      const data = (await response.json()) as {
        status: AgentStatus;
        summary: string;
        fileOperations: TaskResult["fileOperations"];
        toolExecutions: TaskResult["toolExecutions"];
        branch: string;
        commitSha?: string;
        pullRequestId?: string;
        errors: string[];
        warnings: string[];
        durationMs: number;
        totalTokensUsed: number;
        totalCostInCents: number;
        startedAt: string;
        completedAt: string;
      };

      const result: TaskResult = {
        taskId: context.taskId,
        runId: context.runId,
        status: data.status,
        summary: data.summary ?? "",
        fileOperations: data.fileOperations ?? [],
        toolExecutions: data.toolExecutions ?? [],
        branch: data.branch ?? context.branch,
        commitSha: data.commitSha,
        pullRequestId: data.pullRequestId,
        errors: data.errors ?? [],
        warnings: data.warnings ?? [],
        durationMs: data.durationMs ?? 0,
        totalTokensUsed: data.totalTokensUsed ?? 0,
        totalCostInCents: (data.totalCostInCents ?? 0) as TaskResult["totalCostInCents"],
        startedAt: (data.startedAt ?? new Date().toISOString()) as TaskResult["startedAt"],
        completedAt: (data.completedAt ?? new Date().toISOString()) as TaskResult["completedAt"],
      };

      return { ok: true, value: result };
    } catch (err) {
      return {
        ok: false,
        error: toAppError("PI_EXECUTE_FAILED", "Pi executeTask failed", err),
      };
    }
  }

  async getStatus(
    taskId: TaskId,
    runId: RunId,
    _correlationId: CorrelationId,
  ): Promise<Result<{ status: AgentStatus; stepLog?: AgentStepLog[] }>> {
    try {
      const url = `${piBaseUrl()}/status/${taskId}/${runId}`;

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10_000);

      let response: Response;
      try {
        response = await fetch(url, { signal: controller.signal });
      } finally {
        clearTimeout(timeout);
      }

      if (!response.ok) {
        if (response.status === 404) {
          return { ok: true, value: { status: "failed" } };
        }
        return {
          ok: false,
          error: toAppError("PI_STATUS_FAILED", `Pi worker status failed: ${response.status}`),
        };
      }

      const data = (await response.json()) as { status: AgentStatus; stepLog?: AgentStepLog[] };
      return { ok: true, value: { status: data.status, stepLog: data.stepLog } };
    } catch (err) {
      return {
        ok: false,
        error: toAppError("PI_STATUS_FAILED", "Pi getStatus failed", err),
      };
    }
  }

  async getUsage(
    taskId: TaskId,
    runId: RunId,
    _correlationId: CorrelationId,
  ): Promise<Result<{ totalTokens: number; costInCents: number }>> {
    try {
      const url = `${piBaseUrl()}/status/${taskId}/${runId}`;

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10_000);

      let response: Response;
      try {
        response = await fetch(url, { signal: controller.signal });
      } finally {
        clearTimeout(timeout);
      }

      if (!response.ok) {
        return { ok: true, value: { totalTokens: 0, costInCents: 0 } };
      }

      const data = (await response.json()) as { totalTokens?: number; costInCents?: number };
      return {
        ok: true,
        value: {
          totalTokens: typeof data.totalTokens === "number" ? data.totalTokens : 0,
          costInCents: typeof data.costInCents === "number" ? data.costInCents : 0,
        },
      };
    } catch (err) {
      return {
        ok: false,
        error: toAppError("PI_USAGE_FAILED", "Pi getUsage failed", err),
      };
    }
  }

  async cancelTask(
    taskId: TaskId,
    runId: RunId,
    _correlationId: CorrelationId,
  ): Promise<Result<void>> {
    try {
      const url = `${piBaseUrl()}/cancel/${taskId}/${runId}`;

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10_000);

      let response: Response;
      try {
        response = await fetch(url, {
          method: "POST",
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeout);
      }

      if (!response.ok) {
        return {
          ok: false,
          error: toAppError("PI_CANCEL_FAILED", `Pi cancel failed: ${response.status}`),
        };
      }

      return { ok: true, value: undefined };
    } catch (err) {
      return {
        ok: false,
        error: toAppError("PI_CANCEL_FAILED", "Pi cancelTask failed", err),
      };
    }
  }

  async registerRuntime(
    config: AgentRuntimeConfig,
  ): Promise<Result<void>> {
    try {
      const url = `${piBaseUrl()}/register`;

      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          runtime: config.runtime,
          version: config.version,
          hash: config.hash,
          image: config.image,
          tools: config.tools,
          permissions: config.permissions,
          limits: config.limits,
          securityScan: config.securityScan,
        }),
      });

      if (!response.ok) {
        return {
          ok: false,
          error: toAppError("PI_REGISTER_FAILED", `Pi register failed: ${response.status}`),
        };
      }

      return { ok: true, value: undefined };
    } catch (err) {
      return {
        ok: false,
        error: toAppError("PI_REGISTER_FAILED", "Pi registerRuntime failed", err),
      };
    }
  }

  async verifyRuntime(
    _runtime: string,
    _version: string,
  ): Promise<Result<boolean>> {
    return { ok: true, value: true };
  }
}
