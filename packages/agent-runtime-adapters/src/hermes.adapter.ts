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

function hermesBaseUrl(): string {
  return process.env["HERMES_AGENT_URL"] ?? "http://hermes-agent:5001";
}

function toAppError(code: string, message: string, error?: unknown): AppError {
  return new AppError(code, message, error instanceof Error ? error.message : undefined);
}

export class HermesAdapter extends BaseRuntimeAdapter {
  constructor() {
    super("hermes");
  }

  async executeTask(
    context: TaskContext,
    config: AgentRuntimeConfig,
  ): Promise<Result<TaskResult>> {
    try {
      const url = `${hermesBaseUrl()}/execute`;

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
            "HERMES_EXECUTE_FAILED",
            `Hermes agent returned ${response.status} ${response.statusText}: ${text}`,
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
        error: toAppError("HERMES_EXECUTE_FAILED", "Hermes executeTask failed", err),
      };
    }
  }

  async getStatus(
    taskId: TaskId,
    runId: RunId,
    _correlationId: CorrelationId,
  ): Promise<Result<{ status: AgentStatus; stepLog?: AgentStepLog[] }>> {
    try {
      const url = `${hermesBaseUrl()}/status/${taskId}/${runId}`;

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
          error: toAppError("HERMES_STATUS_FAILED", `Hermes status failed: ${response.status}`),
        };
      }

      const data = (await response.json()) as { status: AgentStatus; stepLog?: AgentStepLog[] };
      return { ok: true, value: { status: data.status, stepLog: data.stepLog } };
    } catch (err) {
      return {
        ok: false,
        error: toAppError("HERMES_STATUS_FAILED", "Hermes getStatus failed", err),
      };
    }
  }

  async getUsage(
    taskId: TaskId,
    runId: RunId,
    _correlationId: CorrelationId,
  ): Promise<Result<{ totalTokens: number; costInCents: number }>> {
    try {
      const url = `${hermesBaseUrl()}/status/${taskId}/${runId}`;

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
        error: toAppError("HERMES_USAGE_FAILED", "Hermes getUsage failed", err),
      };
    }
  }

  async cancelTask(
    taskId: TaskId,
    runId: RunId,
    _correlationId: CorrelationId,
  ): Promise<Result<void>> {
    try {
      const url = `${hermesBaseUrl()}/cancel/${taskId}/${runId}`;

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
          error: toAppError("HERMES_CANCEL_FAILED", `Hermes cancel failed: ${response.status}`),
        };
      }

      return { ok: true, value: undefined };
    } catch (err) {
      return {
        ok: false,
        error: toAppError("HERMES_CANCEL_FAILED", "Hermes cancelTask failed", err),
      };
    }
  }

  async registerRuntime(
    config: AgentRuntimeConfig,
  ): Promise<Result<void>> {
    try {
      const url = `${hermesBaseUrl()}/register`;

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
          error: toAppError("HERMES_REGISTER_FAILED", `Hermes register failed: ${response.status}`),
        };
      }

      return { ok: true, value: undefined };
    } catch (err) {
      return {
        ok: false,
        error: toAppError("HERMES_REGISTER_FAILED", "Hermes registerRuntime failed", err),
      };
    }
  }

  async verifyRuntime(
    runtime: string,
    version: string,
  ): Promise<Result<boolean>> {
    try {
      const url = `${hermesBaseUrl()}/verify/${encodeURIComponent(runtime)}/${encodeURIComponent(version)}`;

      const response = await fetch(url);

      if (!response.ok) {
        return { ok: true, value: false };
      }

      const data = (await response.json()) as { passed: boolean };
      return { ok: true, value: data.passed };
    } catch (err) {
      return {
        ok: false,
        error: toAppError("HERMES_VERIFY_FAILED", "Hermes verify failed", err),
      };
    }
  }
}
