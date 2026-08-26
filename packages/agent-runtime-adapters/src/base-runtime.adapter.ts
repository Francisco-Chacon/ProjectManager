import type {
  AgentRuntimeConfig,
  AgentRuntimePort,
  AgentStatus,
  AgentStepLog,
  CorrelationId,
  RunId,
  TaskContext,
  TaskId,
  TaskResult,
  Result,
} from "@inverai/contracts";

export abstract class BaseRuntimeAdapter implements AgentRuntimePort {
  protected readonly runtimeName: string;

  constructor(runtimeName: string) {
    this.runtimeName = runtimeName;
  }

  abstract executeTask(
    context: TaskContext,
    config: AgentRuntimeConfig,
  ): Promise<Result<TaskResult>>;

  abstract getStatus(
    taskId: TaskId,
    runId: RunId,
    correlationId: CorrelationId,
  ): Promise<Result<{ status: AgentStatus; stepLog?: AgentStepLog[] }>>;

  abstract getUsage(
    taskId: TaskId,
    runId: RunId,
    correlationId: CorrelationId,
  ): Promise<Result<{ totalTokens: number; costInCents: number }>>;

  abstract cancelTask(
    taskId: TaskId,
    runId: RunId,
    correlationId: CorrelationId,
  ): Promise<Result<void>>;

  abstract registerRuntime(
    config: AgentRuntimeConfig,
  ): Promise<Result<void>>;

  abstract verifyRuntime(
    runtime: string,
    version: string,
  ): Promise<Result<boolean>>;

  protected notImplemented(_method: string): never {
    throw new Error(`Not implemented: ${_method}`);
  }
}
