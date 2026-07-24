import Docker from "dockerode";
import type { SandboxConfig, CommandResult, SandboxInstance, CorrelationId, ISODateTime } from "@inverai/contracts";

const OPENCODE_INSTALL_CMD = "npm install -g @opencode/cli@latest";
const DEFAULT_IMAGE = "node:20-alpine";
const TASK_TTL_MS = 3_600_000;

interface TaskState {
  taskId: string;
  runId: string;
  status: "pending" | "running" | "completed" | "failed" | "cancelled";
  sandboxId?: string;
  result?: Record<string, unknown>;
  error?: string;
  startedAt: number;
  completedAt?: number;
}

function isoNow(): string {
  return new Date().toISOString();
}

function randomId(): string {
  return `rt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function parseCommand(full: string): { cmd: string; args: string[] } {
  const parts = full.trim().split(/\s+/);
  return { cmd: parts[0] ?? "opencode", args: parts.slice(1) };
}

async function containerExecCmd(
  container: Docker.Container,
  cmd: string,
  args: string[],
  workdir: string,
  timeoutMs: number,
): Promise<CommandResult> {
  const startedAt = isoNow() as ISODateTime;
  const exec = await container.exec({
    Cmd: [cmd, ...args],
    WorkingDir: workdir,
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
    { write: (chunk: Buffer) => { stdout += chunk.toString("utf-8"); } },
    { write: (chunk: Buffer) => { stderr += chunk.toString("utf-8"); } },
  );

  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      wasTimedOut = true;
      reject(new Error("Command execution timed out"));
    }, timeoutMs);
    stream.on("end", () => { clearTimeout(timer); resolve(); });
    stream.on("error", (e: Error) => { clearTimeout(timer); reject(e); });
  }).catch((e: Error) => {
    if (!wasTimedOut) throw e;
  });

  const inspectData = await exec.inspect();
  const completedAt = isoNow() as ISODateTime;
  const executionTimeMs = inspectData.Running
    ? 0
    : new Date(completedAt).getTime() - new Date(startedAt).getTime();

  return {
    exitCode: inspectData.ExitCode ?? (wasTimedOut ? -1 : 0),
    stdout,
    stderr,
    executionTimeMs: Math.max(executionTimeMs, 0),
    startedAt: startedAt as ISODateTime,
    completedAt: completedAt as ISODateTime,
    wasTimedOut,
  };
}

export class OpenCodeRuntimeService {
  private readonly docker: Docker;
  private readonly tasks = new Map<string, TaskState>();
  private cleanupTimer: ReturnType<typeof setInterval>;

  constructor(dockerOptions?: Docker.DockerOptions) {
    const opts = dockerOptions ?? { socketPath: "/var/run/docker.sock" };
    this.docker = new Docker(opts);
    this.cleanupTimer = setInterval(() => this.expireTasks(), 60_000);
    this.cleanupTimer.unref();
  }

  dispose(): void {
    clearInterval(this.cleanupTimer);
  }

  private expireTasks(): void {
    const now = Date.now();
    for (const [id, task] of this.tasks) {
      if (task.status === "running" || task.status === "pending") continue;
      if (now - (task.completedAt ?? task.startedAt) > TASK_TTL_MS) {
        this.tasks.delete(id);
      }
    }
  }

  async execute(
    taskId: string,
    runId: string,
    correlationId: string,
    command: string,
    workspacePath: string,
    envVars: Record<string, string>,
    timeoutSeconds: number,
  ): Promise<Record<string, unknown>> {
    const key = `${taskId}:${runId}`;
    if (this.tasks.has(key)) {
      return {
        ok: false,
        error: "Task already running",
        taskId,
        runId,
      };
    }

    const task: TaskState = {
      taskId,
      runId,
      status: "pending",
      startedAt: Date.now(),
    };
    this.tasks.set(key, task);

    try {
      task.status = "running";

      const labels: Record<string, string> = {
        "inverai.component": "opencode-runtime",
        "inverai.taskId": taskId,
        "inverai.runId": runId,
        "inverai.correlationId": correlationId,
      };

      const allowedCommands = ["npm", "node", "opencode", "git", "sh"];
      labels["inverai.allowedCommands"] = allowedCommands.join(",");

      const container = await this.docker.createContainer({
        Image: DEFAULT_IMAGE,
        Cmd: ["sleep", "infinity"],
        Labels: labels,
        Env: Object.entries({ ...envVars, NODE_ENV: "development" }).map(
          ([k, v]) => `${k}=${v}`,
        ),
        WorkingDir: "/workspace",
        User: "1000:1000",
        HostConfig: {
          SecurityOpt: ["no-new-privileges:true"],
          CapDrop: ["ALL"],
          ReadonlyRootfs: true,
          Tmpfs: { "/workspace": "rw,noexec,nosuid,size=512M" },
          NetworkMode: "bridge",
          CpuShares: 1024,
          Memory: 2 * 1024 * 1024 * 1024,
          MemorySwap: 2 * 1024 * 1024 * 1024,
          PidsLimit: 100,
          AutoRemove: true,
        },
      });

      await container.start();
      task.sandboxId = container.id;

      const installResult = await containerExecCmd(
        container,
        "npm",
        ["install", "-g", "@opencode/cli@latest"],
        "/workspace",
        120_000,
      );

      if (installResult.exitCode !== 0) {
        await container.kill().catch(() => {});
        task.status = "failed";
        task.error = `OpenCode install failed: ${installResult.stderr || installResult.stdout}`;
        task.completedAt = Date.now();
        return {
          ok: false,
          error: task.error,
          taskId,
          runId,
          installOutput: installResult.stdout,
          installError: installResult.stderr,
        };
      }

      const { cmd, args } = parseCommand(command);
      const execResult = await containerExecCmd(
        container,
        cmd,
        args,
        workspacePath,
        timeoutSeconds * 1000,
      );

      await container.kill().catch(() => {});

      task.status = execResult.exitCode === 0 ? "completed" : "failed";
      task.completedAt = Date.now();

      let parsed: Record<string, unknown> = {};
      if (execResult.stdout.trim()) {
        try {
          parsed = JSON.parse(execResult.stdout) as Record<string, unknown>;
        } catch {
          parsed = { rawOutput: execResult.stdout };
        }
      }

      const result: Record<string, unknown> = {
        ok: execResult.exitCode === 0,
        taskId,
        runId,
        status: task.status,
        exitCode: execResult.exitCode,
        ...parsed,
        stdout: execResult.stdout,
        stderr: execResult.stderr,
        executionTimeMs: execResult.executionTimeMs,
        wasTimedOut: execResult.wasTimedOut,
      };

      task.result = result;
      return result;
    } catch (err) {
      task.status = "failed";
      task.error = (err as Error).message;
      task.completedAt = Date.now();

      if (task.sandboxId) {
        try {
          const c = this.docker.getContainer(task.sandboxId);
          await c.kill().catch(() => {});
        } catch {}
      }

      return {
        ok: false,
        error: task.error,
        taskId,
        runId,
      };
    }
  }

  async getStatus(taskId: string, runId: string): Promise<Record<string, unknown>> {
    const key = `${taskId}:${runId}`;
    const task = this.tasks.get(key);
    if (!task) {
      return { status: "unknown", taskId, runId };
    }

    if (task.sandboxId) {
      try {
        const container = this.docker.getContainer(task.sandboxId);
        const info = await container.inspect();
        return {
          status: task.status,
          taskId,
          runId,
          sandboxStatus: info.State.Status,
          startedAt: task.startedAt,
          completedAt: task.completedAt,
        };
      } catch {
        return {
          status: task.status,
          taskId,
          runId,
          sandboxDestroyed: true,
        };
      }
    }

    return {
      status: task.status,
      taskId,
      runId,
    };
  }

  async cancel(taskId: string, runId: string): Promise<Record<string, unknown>> {
    const key = `${taskId}:${runId}`;
    const task = this.tasks.get(key);
    if (!task) {
      return { cancelled: false, error: "Task not found", taskId, runId };
    }

    if (task.sandboxId) {
      try {
        const container = this.docker.getContainer(task.sandboxId);
        await container.kill().catch(() => {});
      } catch {}
    }

    task.status = "cancelled";
    task.completedAt = Date.now();
    return { cancelled: true, taskId, runId };
  }

  async register(config: Record<string, unknown>): Promise<Record<string, unknown>> {
    return {
      registered: true,
      runtime: config["runtime"] ?? "opencode",
      version: config["version"] ?? "unknown",
      status: "registered",
    };
  }

  async verify(runtime: string, version: string): Promise<Record<string, unknown>> {
    try {
      const container = await this.docker.createContainer({
        Image: DEFAULT_IMAGE,
        Cmd: ["sh", "-c", `npm list -g @opencode/cli 2>/dev/null || echo "not installed"`],
        AttachStdout: true,
        AttachStderr: true,
        HostConfig: { AutoRemove: true },
      });
      await container.start();
      const result = await containerExecCmd(container, "sh", ["-c", "which opencode 2>/dev/null && opencode --version 2>/dev/null || echo 'not found'"], "/tmp", 30_000);
      const hasOpenCode = result.stdout.includes("opencode") && !result.stdout.includes("not found");
      return { passed: hasOpenCode, runtime, version, stub: false };
    } catch {
      return { passed: false, runtime, version, stub: false, error: "Could not verify" };
    }
  }

  health(): Record<string, unknown> {
    return {
      status: "ok",
      service: "opencode-runtime",
      stub: false,
      activeTasks: this.tasks.size,
      timestamp: isoNow(),
    };
  }
}
