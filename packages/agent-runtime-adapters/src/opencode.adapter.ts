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

function toAppError(code: string, message: string, error?: unknown): AppError {
  return new AppError(code, message, error instanceof Error ? error.message : undefined);
}

function buildOpenCodeCommand(context: TaskContext, config: AgentRuntimeConfig): string {
  const model = context.model;
  if (!model) {
    throw new Error("No se especificó un modelo para la ejecución del agente.");
  }
  const args = [
    "opencode",
    "run",
    "--format", "json",
    "--auto",
    "--model", model,
    "--dir", config.permissions.allowedPaths[0] ?? "/workspace",
  ];

  const description = context.description || "Implement the task described in this repository";
  args.push(JSON.stringify(description));

  return args.join(" ");
}

function parseOpenCodeOutput(raw: string, context: TaskContext): TaskResult {
  const defaultNow = new Date().toISOString();

  try {
    const data = JSON.parse(raw) as {
      status?: string;
      summary?: string;
      fileOperations?: TaskResult["fileOperations"];
      toolExecutions?: TaskResult["toolExecutions"];
      commitSha?: string;
      pullRequestId?: string;
      errors?: string[];
      warnings?: string[];
      durationMs?: number;
      totalTokensUsed?: number;
      totalCostInCents?: number;
      startedAt?: string;
      completedAt?: string;
    };

    return {
      taskId: context.taskId,
      runId: context.runId,
      status: (data.status as AgentStatus) ?? "completed",
      summary: data.summary ?? "",
      fileOperations: data.fileOperations ?? [],
      toolExecutions: data.toolExecutions ?? [],
      branch: context.branch,
      commitSha: data.commitSha,
      pullRequestId: data.pullRequestId,
      errors: data.errors ?? [],
      warnings: data.warnings ?? [],
      durationMs: data.durationMs ?? 0,
      totalTokensUsed: data.totalTokensUsed ?? 0,
      totalCostInCents: (data.totalCostInCents ?? 0) as TaskResult["totalCostInCents"],
      startedAt: (data.startedAt ?? defaultNow) as TaskResult["startedAt"],
      completedAt: (data.completedAt ?? defaultNow) as TaskResult["completedAt"],
    };
  } catch {
    return {
      taskId: context.taskId,
      runId: context.runId,
      status: "completed",
      summary: raw.slice(0, 2000),
      fileOperations: [],
      toolExecutions: [],
      branch: context.branch,
      errors: [],
      warnings: ["OpenCode output could not be parsed as JSON; raw output captured as summary"],
      durationMs: 0,
      totalTokensUsed: 0,
      totalCostInCents: 0 as TaskResult["totalCostInCents"],
      startedAt: defaultNow as TaskResult["startedAt"],
      completedAt: defaultNow as TaskResult["completedAt"],
    };
  }
}

export class OpenCodeAdapter extends BaseRuntimeAdapter {
  constructor() {
    super("opencode");
  }

  private getExecUrl(resource = ""): string {
    const base = process.env["OPENCODE_EXEC_URL"];
    if (!base) {
      throw new Error(
        "OPENCODE_EXEC_URL is not configured. Set this environment variable to point to the opencode-runtime service (e.g. http://opencode-runtime:7070). The agent flow requires this service.",
      );
    }
    return `${base}${resource}`;
  }

  async executeTask(
    context: TaskContext,
    config: AgentRuntimeConfig,
  ): Promise<Result<TaskResult>> {
    try {
      const command = buildOpenCodeCommand(context, config);
      const execUrl = this.getExecUrl("/execute");
      const resultUrl = this.getExecUrl(`/result/${context.taskId}/${context.runId}`);

      // Dispara el trabajo en el runtime; el POST responde rápido.
      const controller = new AbortController();
      const dispatchTimeout = setTimeout(() => controller.abort(), 30_000);

      let response: Response;
      try {
        response = await fetch(execUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            command,
            taskId: context.taskId,
            runId: context.runId,
            correlationId: context.correlationId,
            workspacePath: config.permissions.allowedPaths[0] ?? "/workspace",
            environmentVariables: context.environmentVariables ?? {},
            timeoutSeconds: context.timeoutSeconds,
            context: {
              taskId: context.taskId,
              runId: context.runId,
              description: context.description,
              branch: context.branch,
              baseCommit: context.baseCommit,
              organizationId: context.organizationId,
              projectId: context.projectId,
              repositoryId: context.repositoryId,
              worktreeId: context.worktreeId,
              requirementId: context.requirementId,
              model: context.model,
              provider: context.provider,
              skills: context.skills ?? [],
              repositoryUrl: context.repositoryUrl,
              taskType: context.taskType,
            },
          }),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(dispatchTimeout);
      }

      if (!response.ok) {
        if (response.status === 404) {
          return {
            ok: false,
            error: toAppError(
              "OPENCODE_RUNTIME_UNAVAILABLE",
              "OpenCode runtime is not available. Verify the opencode-runtime service is running.",
            ),
          };
        }
        const errorText = await response.text().catch(() => "unknown error");
        return {
          ok: false,
          error: toAppError(
            "OPENCODE_EXECUTE_FAILED",
            `OpenCode execution failed: ${response.status} ${errorText}`,
          ),
        };
      }

      // El POST disparó el trabajo y respondió. Hacer polling del resultado.
      const deadline = Date.now() + (context.timeoutSeconds + 120) * 1000;
      let lastErr: unknown;
      while (Date.now() < deadline) {
        await new Promise((r) => setTimeout(r, 3000));
        const pollController = new AbortController();
        const pollTimeout = setTimeout(() => pollController.abort(), 60_000);
        let pollRes: Response;
        try {
          pollRes = await fetch(resultUrl, { signal: pollController.signal });
        } catch (e) {
          lastErr = e;
          clearTimeout(pollTimeout);
          continue;
        } finally {
          clearTimeout(pollTimeout);
        }
        if (!pollRes.ok) {
          lastErr = new Error(`result status ${pollRes.status}`);
          continue;
        }
        const data = (await pollRes.json()) as {
          status?: string;
          result?: TaskResult | null;
          error?: string | null;
        };
        if (data.status === "completed" && data.result) {
          return { ok: true, value: data.result };
        }
        if (data.status === "failed") {
          return {
            ok: false,
            error: toAppError("OPENCODE_EXECUTE_FAILED", data.error ?? "OpenCode run reported failure"),
          };
        }
      }

      return {
        ok: false,
        error: toAppError(
          "OPENCODE_EXECUTE_TIMEOUT",
          "OpenCode execution timed out while waiting for the result",
          lastErr,
        ),
      };
    } catch (err) {
      console.error(`[OpenCode] executeTask threw: ${err instanceof Error ? err.stack ?? err.message : String(err)}`);
      return {
        ok: false,
        error: toAppError("OPENCODE_EXECUTE_FAILED", "OpenCode executeTask failed", err),
      };
    }
  }

  async getStatus(
    taskId: TaskId,
    runId: RunId,
    _correlationId: CorrelationId,
  ): Promise<Result<{ status: AgentStatus; stepLog?: AgentStepLog[] }>> {
    try {
      const url = this.getExecUrl(`/status/${taskId}/${runId}`);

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
          error: toAppError("OPENCODE_STATUS_FAILED", `OpenCode status failed: ${response.status}`),
        };
      }

      const data = (await response.json()) as { status: AgentStatus; stepLog?: AgentStepLog[] };
      return { ok: true, value: { status: data.status, stepLog: data.stepLog } };
    } catch (err) {
      return {
        ok: false,
        error: toAppError("OPENCODE_STATUS_FAILED", "OpenCode getStatus failed", err),
      };
    }
  }

  async getUsage(
    taskId: TaskId,
    runId: RunId,
    _correlationId: CorrelationId,
  ): Promise<Result<{ totalTokens: number; costInCents: number }>> {
    try {
      const url = this.getExecUrl(`/status/${taskId}/${runId}`);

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
          return { ok: true, value: { totalTokens: 0, costInCents: 0 } };
        }
        return {
          ok: false,
          error: toAppError("OPENCODE_USAGE_FAILED", `OpenCode usage failed: ${response.status}`),
        };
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
        error: toAppError("OPENCODE_USAGE_FAILED", "OpenCode getUsage failed", err),
      };
    }
  }

  async cancelTask(
    taskId: TaskId,
    runId: RunId,
    _correlationId: CorrelationId,
  ): Promise<Result<void>> {
    try {
      const url = this.getExecUrl(`/cancel/${taskId}/${runId}`);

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
          error: toAppError("OPENCODE_CANCEL_FAILED", `OpenCode cancel failed: ${response.status}`),
        };
      }

      return { ok: true, value: undefined };
    } catch (err) {
      return {
        ok: false,
        error: toAppError("OPENCODE_CANCEL_FAILED", "OpenCode cancelTask failed", err),
      };
    }
  }

  async registerRuntime(
    config: AgentRuntimeConfig,
  ): Promise<Result<void>> {
    try {
      const url = this.getExecUrl("/register");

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
          error: toAppError("OPENCODE_REGISTER_FAILED", `OpenCode register failed: ${response.status}`),
        };
      }

      return { ok: true, value: undefined };
    } catch (err) {
      return {
        ok: false,
        error: toAppError("OPENCODE_REGISTER_FAILED", "OpenCode registerRuntime failed", err),
      };
    }
  }

  async verifyRuntime(
    runtime: string,
    version: string,
  ): Promise<Result<boolean>> {
    try {
      const url = this.getExecUrl(
        `/verify/${encodeURIComponent(runtime)}/${encodeURIComponent(version)}`,
      );

      const response = await fetch(url);

      if (!response.ok) {
        return { ok: true, value: false };
      }

      const data = (await response.json()) as { passed: boolean };
      return { ok: true, value: data.passed };
    } catch (err) {
      return {
        ok: false,
        error: toAppError("OPENCODE_VERIFY_FAILED", "OpenCode verify failed", err),
      };
    }
  }
}
