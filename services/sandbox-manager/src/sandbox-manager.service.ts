import Docker from "dockerode";
import type {
  SandboxPort,
  SandboxConfig,
  SandboxInstance,
  SandboxStatus,
  CommandResult,
  Result,
  CorrelationId,
  SandboxLimits,
  ISODateTime,
  OrgId,
  ProjectId,
  TaskId,
  RunId,
  WorktreeId,
} from "@inverai/contracts";
import { validateCommand } from "./command-allowlist.js";
import { SandboxLimitTracker } from "./sandbox-limits.js";

const DEFAULT_IMAGE = "node:20-alpine";
const DEFAULT_CONTAINER_USER = "1000:1000";
// Workspace en memoria. Se quita `noexec` para permitir que binarios nativos
// (esbuild/vite/nest/next) se ejecuten desde /workspace y el build se valide
// de verdad. La ejecución arbitraria ya es posible vía node/npm/sh (que son
// comandos permitidos), por lo que `noexec` no aportaba una barrera real; el
// aislamiento se mantiene con CapDrop ALL, no-root, rootfs read-only y sin
// montar el socket Docker. Se conserva `nosuid`.
const DEFAULT_WORKSPACE_TMPFS = "rw,nosuid,size=4096M,mode=1777";
const DOCKER_SOCKET_PATH = "/var/run/docker.sock";

function isoNow(): ISODateTime {
  return new Date().toISOString() as ISODateTime;
}

function asIso(v: string): ISODateTime {
  return v as ISODateTime;
}

function ok<T>(value: T): Result<T> {
  return { ok: true, value };
}

function err<E extends Error = Error>(message: string, cause?: unknown): Result<never, E> {
  const error = new Error(message) as E;
  if (cause instanceof Error) (error as Error).cause = cause;
  return { ok: false, error };
}

export class SandboxManagerService implements SandboxPort {
  private readonly docker: Docker;
  private readonly limitTrackers = new Map<string, SandboxLimitTracker>();

  constructor(dockerOptions?: Docker.DockerOptions) {
    this.docker = new Docker(dockerOptions ?? { socketPath: DOCKER_SOCKET_PATH });
  }

  async createSandbox(
    config: SandboxConfig,
    _correlationId: CorrelationId,
  ): Promise<Result<SandboxInstance>> {
    const limits = config.limits;
    const labels = this.buildLabels(config);

    try {
      const container = await this.docker.createContainer({
        Image: config.image || DEFAULT_IMAGE,
        Cmd: ["sleep", "infinity"],
        Labels: labels,
        Env: this.buildEnv(config),
        WorkingDir: "/workspace",
        User: config.containerUser || DEFAULT_CONTAINER_USER,
        HostConfig: {
          SecurityOpt: ["no-new-privileges:true"],
          CapDrop: ["ALL"],
          ReadonlyRootfs: true,
          Tmpfs: { "/workspace": DEFAULT_WORKSPACE_TMPFS },
          NetworkMode: config.networkEnabled ? "bridge" : "none",
          CpuShares: Math.floor(Math.max(limits.maxCpuCores, 0.1) * 1024),
          Memory: limits.maxMemoryMb * 1024 * 1024,
          MemorySwap: limits.maxMemoryMb * 1024 * 1024,
          PidsLimit: limits.maxProcesses,
          DiskQuota: limits.maxDiskMb * 1024 * 1024,
          AutoRemove: true,
          Mounts: [],
        },
      });

      await container.start();

      const now = isoNow();
      this.limitTrackers.set(container.id, new SandboxLimitTracker());

      return ok<SandboxInstance>({
        id: container.id,
        containerId: container.id,
        status: "running",
        config,
        createdAt: now,
        startedAt: now,
        filesModified: 0,
        linesModified: 0,
      });
    } catch (cause) {
      return err(`Failed to create sandbox: ${(cause as Error).message}`, cause);
    }
  }

  async destroySandbox(
    sandboxId: string,
    _correlationId: CorrelationId,
  ): Promise<Result<void>> {
    try {
      const container = this.docker.getContainer(sandboxId);

      await container.kill().catch((e: Error) => {
        if (!this.isContainerNotFound(e) && !this.isNotRunning(e)) throw e;
      });

      await container.remove({ force: true }).catch((e: Error) => {
        if (!this.isContainerNotFound(e)) throw e;
      });

      this.limitTrackers.delete(sandboxId);
      return ok(undefined);
    } catch (cause) {
      return err(`Failed to destroy sandbox ${sandboxId}: ${(cause as Error).message}`, cause);
    }
  }

  async executeCommand(
    sandboxId: string,
    command: string,
    args: string[],
    workdir: string,
    timeoutMs: number,
    _correlationId: CorrelationId,
    onChunk?: (chunk: string) => void,
  ): Promise<Result<CommandResult>> {
    const instance = this.limitTrackers.get(sandboxId);
    if (!instance) {
      return err(`Sandbox ${sandboxId} not tracked`);
    }

    const container = this.docker.getContainer(sandboxId);

    try {
      const containerInspect = await container.inspect();
      const allowedCommands = (containerInspect.Config?.Labels?.["inverai.allowedCommands"] ?? "")
        .split(",")
        .filter(Boolean);

      if (allowedCommands.length > 0 && !validateCommand(command, allowedCommands)) {
        return err(`Command "${command}" is not in the allowed list for sandbox ${sandboxId}`);
      }

      const limitsConfig = this.extractLimitsConfig(containerInspect);
      if (limitsConfig && !instance.isWithinLimits(limitsConfig)) {
        return err(
          `Sandbox ${sandboxId} exceeded file/line modification limits`,
        );
      }
    } catch (cause) {
      return err(`Failed to inspect sandbox ${sandboxId}: ${(cause as Error).message}`, cause);
    }

    const targetWorkdir = workdir || "/workspace";
    const timeout = timeoutMs || 600_000;

    const startedAt = isoNow();

    try {
      const exec = await container.exec({
        Cmd: [command, ...args],
        WorkingDir: targetWorkdir,
        AttachStdout: true,
        AttachStderr: true,
        Tty: false,
      });

      let stdout = "";
      let stderr = "";
      let wasTimedOut = false;

      const stream = await exec.start({ Detach: false, Tty: false });

      container.modem.demuxStream(
        stream,
        { write: (chunk: Buffer) => { const s = chunk.toString("utf-8"); stdout += s; onChunk?.(s); } },
        { write: (chunk: Buffer) => { stderr += chunk.toString("utf-8"); } },
      );

      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => {
          wasTimedOut = true;
          reject(new Error("Command execution timed out"));
        }, timeout);

        stream.on("end", () => {
          clearTimeout(timer);
          resolve();
        });

        stream.on("error", (streamErr: Error) => {
          clearTimeout(timer);
          reject(streamErr);
        });
      }).catch((streamErr: Error) => {
        if (!wasTimedOut) throw streamErr;
      });

      const inspectData = await exec.inspect();

      if (
        command === "git" &&
        (args[0] === "diff" || args[0] === "add" || args[0] === "commit")
      ) {
        const lineCount = stdout.split("\n").filter((l) =>
          l.startsWith("+") || l.startsWith("-")
        ).length;
        instance.trackFileChange("git-tracked", lineCount);
      }

      const completedAt = isoNow();
      const executionTimeMs = inspectData.Running
        ? 0
        : new Date(completedAt).getTime() - new Date(startedAt).getTime();

      return ok<CommandResult>({
        exitCode: inspectData.ExitCode ?? (wasTimedOut ? -1 : 0),
        stdout,
        stderr,
        executionTimeMs: Math.max(executionTimeMs, 0),
        startedAt,
        completedAt,
        wasTimedOut,
      });
    } catch (cause) {
      const errorMessage = (cause as Error).message;
      if (errorMessage === "Command execution timed out") {
        return ok<CommandResult>({
          exitCode: -1,
          stdout: "",
          stderr: "",
          executionTimeMs: timeout,
          startedAt,
          completedAt: isoNow(),
          wasTimedOut: true,
        });
      }
      return err(
        `Command execution failed in sandbox ${sandboxId}: ${errorMessage}`,
        cause,
      );
    }
  }

  async getSandboxStatus(
    sandboxId: string,
    _correlationId: CorrelationId,
  ): Promise<Result<SandboxInstance>> {
    try {
      const container = this.docker.getContainer(sandboxId);
      const inspect = await container.inspect();
      const tracker = this.limitTrackers.get(sandboxId);

      const status: SandboxStatus = inspect.State.Running
        ? "running"
        : inspect.State.Paused
          ? "idle"
          : inspect.State.Dead
            ? "failed"
            : inspect.State.OOMKilled
              ? "failed"
              : "destroyed";

      const config = this.extractConfigFromLabels(inspect);

      if (!config) {
        return err(`Sandbox ${sandboxId} has no InverAI configuration labels`);
      }

      const cpuUsage = this.calcCpuPercent(inspect);
      const memUsageMb = undefined;

      return ok<SandboxInstance>({
        id: sandboxId,
        containerId: sandboxId,
        status,
        config,
        createdAt: asIso(inspect.Created),
        startedAt: asIso(inspect.State.StartedAt),
        destroyedAt: asIso(inspect.State.FinishedAt),
        filesModified: tracker?.filesModified ?? 0,
        linesModified: tracker?.linesModified ?? 0,
        cpuUsagePercent: cpuUsage,
        memoryUsageMb: memUsageMb,
      });
    } catch (cause) {
      if (this.isContainerNotFound(cause as Error)) {
        return ok<SandboxInstance>({
          id: sandboxId,
          containerId: sandboxId,
          status: "destroyed",
          config: {} as SandboxConfig,
          createdAt: "" as ISODateTime,
          filesModified: 0,
          linesModified: 0,
        });
      }
      return err(
        `Failed to get sandbox ${sandboxId} status: ${(cause as Error).message}`,
        cause,
      );
    }
  }

  async stopSandbox(
    sandboxId: string,
    _correlationId: CorrelationId,
  ): Promise<Result<void>> {
    try {
      const container = this.docker.getContainer(sandboxId);
      await container.stop().catch((e: Error) => {
        if (!this.isNotRunning(e) && !this.isContainerNotFound(e)) throw e;
      });
      return ok(undefined);
    } catch (cause) {
      return err(
        `Failed to stop sandbox ${sandboxId}: ${(cause as Error).message}`,
        cause,
      );
    }
  }

  async listActiveSandboxes(
    organizationId: string,
    _correlationId: CorrelationId,
  ): Promise<Result<SandboxInstance[]>> {
    try {
      const filters = {
        label: [`inverai.organizationId=${organizationId}`],
        status: ["running", "paused", "created"],
      };

      const containers = await this.docker.listContainers({ filters });

      const instances: SandboxInstance[] = [];

      for (const info of containers) {
        const container = this.docker.getContainer(info.Id);
        const inspect = await container.inspect();
        const config = this.extractConfigFromLabels(inspect);
        const tracker = this.limitTrackers.get(info.Id);

        const status: SandboxStatus = inspect.State.Running
          ? "running"
          : inspect.State.Paused
            ? "idle"
            : "creating";

        if (!config) continue;

        instances.push({
          id: info.Id,
          containerId: info.Id,
          status,
          config,
          createdAt: asIso(inspect.Created),
          startedAt: asIso(inspect.State.StartedAt),
          filesModified: tracker?.filesModified ?? 0,
          linesModified: tracker?.linesModified ?? 0,
        });
      }

      return ok(instances);
    } catch (cause) {
      return err(
        `Failed to list sandboxes for org ${organizationId}: ${(cause as Error).message}`,
        cause,
      );
    }
  }

  async destroyAllSandboxes(
    organizationId: string,
    _correlationId: CorrelationId,
  ): Promise<Result<number>> {
    try {
      const filters = {
        label: [`inverai.organizationId=${organizationId}`],
      };

      const containers = await this.docker.listContainers({ filters, all: true });
      let destroyedCount = 0;

      for (const info of containers) {
        const container = this.docker.getContainer(info.Id);
        try {
          await container.kill().catch((e: Error) => {
            if (!this.isContainerNotFound(e) && !this.isNotRunning(e)) throw e;
          });
          await container.remove({ force: true }).catch((e: Error) => {
            if (!this.isContainerNotFound(e)) throw e;
          });
          this.limitTrackers.delete(info.Id);
          destroyedCount++;
        } catch {
          const killResult = await container.kill().catch(() => null);
          if (killResult === null) continue;
          await container.remove({ force: true }).catch(() => null);
          this.limitTrackers.delete(info.Id);
          destroyedCount++;
        }
      }

      return ok(destroyedCount);
    } catch (cause) {
      return err(
        `Failed to destroy sandboxes for org ${organizationId}: ${(cause as Error).message}`,
        cause,
      );
    }
  }

  private buildLabels(config: SandboxConfig): Record<string, string> {
    return {
      "inverai.taskId": config.taskId,
      "inverai.runId": config.runId,
      "inverai.organizationId": config.organizationId,
      "inverai.projectId": config.projectId,
      "inverai.worktreeId": config.worktreeId,
      "inverai.allowedCommands": config.allowedCommands.join(","),
      "inverai.networkEnabled": String(config.networkEnabled),
      "inverai.maxFilesToModify": String(config.limits.maxFilesToModify),
      "inverai.maxLinesToModify": String(config.limits.maxLinesToModify),
    };
  }

  private buildEnv(config: SandboxConfig): string[] {
    const env: string[] = [
      `TASK_ID=${config.taskId}`,
      `RUN_ID=${config.runId}`,
      `ORGANIZATION_ID=${config.organizationId}`,
      `PROJECT_ID=${config.projectId}`,
      `WORKTREE_ID=${config.worktreeId}`,
    ];

    for (const [key, value] of Object.entries(config.environmentVariables)) {
      env.push(`${key}=${value}`);
    }

    return env;
  }

  private extractConfigFromLabels(
    inspect: Docker.ContainerInspectInfo,
  ): SandboxConfig | null {
    const labels = inspect.Config?.Labels;
    if (!labels?.["inverai.taskId"]) return null;

    const limits: SandboxLimits = {
      maxCpuCores: (inspect.HostConfig?.CpuShares ?? 1024) / 1024,
      maxMemoryMb: Math.round((inspect.HostConfig?.Memory ?? 0) / 1024 / 1024),
      maxDiskMb: Math.round((inspect.HostConfig?.DiskQuota ?? 0) / 1024 / 1024),
      maxProcesses: inspect.HostConfig?.PidsLimit ?? 64,
      maxTimeoutSeconds: 600,
      maxFilesToModify: Number(labels["inverai.maxFilesToModify"]) || 1000,
      maxLinesToModify: Number(labels["inverai.maxLinesToModify"]) || 10000,
    };

    return {
      taskId: labels["inverai.taskId"] as TaskId,
      runId: (labels["inverai.runId"] ?? "") as RunId,
      organizationId: (labels["inverai.organizationId"] ?? "") as OrgId,
      projectId: (labels["inverai.projectId"] ?? "") as ProjectId,
      worktreeId: (labels["inverai.worktreeId"] ?? "") as WorktreeId,
      image: inspect.Config?.Image ?? DEFAULT_IMAGE,
      allowedCommands: (labels["inverai.allowedCommands"] ?? "").split(",").filter(Boolean),
      allowedNetworkDestinations: [],
      environmentVariables: {},
      workspacePath: "/workspace",
      limits,
      networkEnabled: labels["inverai.networkEnabled"] === "true",
      containerUser: inspect.Config?.User ?? DEFAULT_CONTAINER_USER,
    };
  }

  private extractLimitsConfig(
    inspect: Docker.ContainerInspectInfo,
  ): SandboxLimits | null {
    const labels = inspect.Config?.Labels;
    if (!labels) return null;

    return {
      maxCpuCores: (inspect.HostConfig?.CpuShares ?? 1024) / 1024,
      maxMemoryMb: Math.round((inspect.HostConfig?.Memory ?? 0) / 1024 / 1024),
      maxDiskMb: Math.round((inspect.HostConfig?.DiskQuota ?? 0) / 1024 / 1024),
      maxProcesses: inspect.HostConfig?.PidsLimit ?? 64,
      maxTimeoutSeconds: 60,
      maxFilesToModify: Number(labels["inverai.maxFilesToModify"]) || 1000,
      maxLinesToModify: Number(labels["inverai.maxLinesToModify"]) || 10000,
    };
  }

  private calcCpuPercent(inspect: Docker.ContainerInspectInfo): number | undefined {
    if (!inspect.State.Running) return undefined;

    const raw = inspect as unknown as Record<string, unknown>;
    const cpuStats = raw["cpu_stats"] as Record<string, unknown> | undefined;
    if (!cpuStats) return undefined;

    const precpuStats = raw["precpu_stats"] as Record<string, unknown> | undefined;
    if (!precpuStats) return undefined;

    const cpuUsage = (cpuStats["cpu_usage"] as Record<string, number> | undefined)
      ?.["total_usage"] ?? 0;
    const precpuUsage = (precpuStats["cpu_usage"] as Record<string, number> | undefined)
      ?.["total_usage"] ?? 0;
    const cpuDelta = cpuUsage - precpuUsage;

    const systemCpu = (cpuStats["system_cpu_usage"] as number) ?? 0;
    const preSystemCpu = (precpuStats["system_cpu_usage"] as number) ?? 0;
    const systemDelta = systemCpu - preSystemCpu;

    const onlineCpus = (cpuStats["online_cpus"] as number) ?? 1;

    if (systemDelta <= 0 || cpuDelta <= 0) return undefined;

    return Math.round((cpuDelta / systemDelta) * onlineCpus * 10000) / 100;
  }

  private isContainerNotFound(error: Error): boolean {
    return (
      error.message.includes("No such container") ||
      error.message.includes("status code 404")
    );
  }

  private isNotRunning(error: Error): boolean {
    return (
      error.message.includes("not running") ||
      error.message.includes("is not running") ||
      error.message.includes("status code 304")
    );
  }
}
