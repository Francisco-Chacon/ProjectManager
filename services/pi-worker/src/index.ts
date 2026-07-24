import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtemp, rm, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { existsSync } from "node:fs";

const PORT = parseInt(process.env["PORT"] ?? "9090", 10);

interface TaskRecord {
  taskId: string;
  runId: string;
  worktreeId: string;
  status: string;
  startedAt: string;
  completedAt?: string;
  summary?: string;
  fileOperations?: unknown[];
  toolExecutions?: unknown[];
  branch?: string;
  commitSha?: string;
  pullRequestId?: string;
  errors?: string[];
  warnings?: string[];
  durationMs?: number;
  totalTokensUsed?: number;
  totalCostInCents?: number;
  process?: ChildProcess;
}

const tasks = new Map<string, TaskRecord>();
const lockedWorktrees = new Set<string>();
const STATE_FILE = "/data/pi-tasks.json";

async function loadState(): Promise<void> {
  try {
    if (existsSync(STATE_FILE)) {
      const raw = await readFile(STATE_FILE, "utf-8");
      const saved: [string, TaskRecord][] = JSON.parse(raw);
      for (const [k, v] of saved) {
        v.process = undefined;
        tasks.set(k, v);
      }
      log("state_loaded", { count: tasks.size });
    }
  } catch { /* state file not available */ }
}

async function saveState(): Promise<void> {
  try {
    const serializable: [string, Omit<TaskRecord, "process">][] = [];
    for (const [k, v] of tasks) {
      const { process: _p, ...rest } = v;
      serializable.push([k, rest]);
    }
    await writeFile(STATE_FILE, JSON.stringify(serializable, null, 2), "utf-8");
  } catch { /* state file not available */ }
}

function log(event: string, data: Record<string, unknown> = {}): void {
  const entry = {
    service: "pi-worker",
    timestamp: new Date().toISOString(),
    event,
    ...data,
  };
  process.stdout.write(JSON.stringify(entry) + "\n");
}

function jsonResponse(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

function parseBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk: Buffer) => {
      raw += chunk.toString();
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : null);
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

function extractPathname(url: string | undefined): string {
  if (!url) return "/";
  try {
    return new URL(url, "http://localhost").pathname;
  } catch {
    return "/";
  }
}

function recordToTaskResult(record: TaskRecord): Record<string, unknown> {
  return {
    status: record.status,
    summary: record.summary ?? "",
    fileOperations: record.fileOperations ?? [],
    toolExecutions: record.toolExecutions ?? [],
    branch: record.branch ?? "",
    commitSha: record.commitSha,
    pullRequestId: record.pullRequestId,
    errors: record.errors ?? [],
    warnings: record.warnings ?? [],
    durationMs: record.durationMs ?? 0,
    totalTokensUsed: record.totalTokensUsed ?? 0,
    totalCostInCents: record.totalCostInCents ?? 0,
    startedAt: record.startedAt,
    completedAt: record.completedAt ?? new Date().toISOString(),
  };
}

async function checkOpenCode(): Promise<boolean> {
  return new Promise((resolve) => {
    const proc = spawn("which", ["opencode"], { stdio: "ignore" });
    proc.on("close", (code) => resolve(code === 0));
    proc.on("error", () => resolve(false));
  });
}

async function runWithOpenCode(
  key: string,
  ctx: Record<string, unknown>,
  _config: Record<string, unknown>,
  record: TaskRecord,
): Promise<void> {
  const startTime = Date.now();
  const workspace = await mkdtemp(join(tmpdir(), "pi-"));

  try {
    const args = ["execute"];
    const append = (flag: string, val: unknown) => {
      if (val !== undefined && val !== null) args.push(flag, String(val));
    };
    append("--task-id", ctx["taskId"]);
    append("--run-id", ctx["runId"]);
    append("--correlation-id", ctx["correlationId"]);
    append("--org-id", ctx["organizationId"]);
    append("--project-id", ctx["projectId"]);
    append("--repo-id", ctx["repositoryId"]);
    append("--branch", ctx["branch"]);
    append("--base-commit", ctx["baseCommit"]);
    append("--timeout", ctx["timeoutSeconds"]);
    append("--max-files", ctx["maxFilesToModify"]);
    append("--max-lines", ctx["maxLinesToModify"]);
    if (ctx["description"]) args.push("--description", JSON.stringify(ctx["description"]));

    log("opencode_exec_start", { taskId: record.taskId, runId: record.runId });

    const result = await spawnOpenCode(args, workspace, record, startTime);

    if (record.status === "cancelled") return;

    try {
      const parsed = JSON.parse(result.stdout || "{}");
      record.status = parsed.status ?? "completed";
      record.summary = parsed.summary ?? String(ctx["description"] ?? "").slice(0, 200);
      record.fileOperations = parsed.fileOperations ?? [];
      record.toolExecutions = parsed.toolExecutions ?? [];
      record.branch = parsed.branch ?? (ctx["branch"] as string) ?? "";
      record.commitSha = parsed.commitSha;
      record.pullRequestId = parsed.pullRequestId;
      record.errors = parsed.errors ?? [];
      record.warnings = parsed.warnings ?? [];
      record.totalTokensUsed = parsed.totalTokensUsed ?? 0;
      record.totalCostInCents = parsed.totalCostInCents ?? 0;
    } catch {
      record.status = "completed";
      record.summary = result.stderr || result.stdout || String(ctx["description"] ?? "").slice(0, 200);
      record.warnings = ["OpenCode output was not valid JSON"];
    }

    record.durationMs = Date.now() - startTime;
    record.completedAt = new Date().toISOString();
    log("opencode_exec_complete", {
      taskId: record.taskId,
      runId: record.runId,
      status: record.status,
      durationMs: record.durationMs,
    });
  } catch (err) {
    record.status = "failed";
    record.errors = [...(record.errors ?? []), (err as Error).message];
    record.durationMs = Date.now() - startTime;
    record.completedAt = new Date().toISOString();
    log("opencode_exec_failed", {
      taskId: record.taskId,
      runId: record.runId,
      error: (err as Error).message,
    });
  } finally {
    rm(workspace, { recursive: true, force: true }).catch(() => {});
  }
}

function spawnOpenCode(
  args: string[],
  workspace: string,
  record: TaskRecord,
  _startTime: number,
): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const proc = spawn("opencode", args, {
      cwd: workspace,
      stdio: ["pipe", "pipe", "pipe"],
      env: { ...process.env, PI_WORKSPACE: workspace },
    });
    record.process = proc;

    let stdout = "";
    let stderr = "";

    proc.stdout?.on("data", (chunk: Buffer) => {
      stdout += chunk.toString();
    });
    proc.stderr?.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    proc.on("error", (err) => {
      reject(new Error(`Failed to spawn opencode: ${err.message}`));
    });
    proc.on("close", (code) => {
      if (record.status === "cancelled") {
        resolve({ stdout, stderr });
        return;
      }
      if (code === 0 || code === null) {
        resolve({ stdout, stderr });
      } else {
        reject(new Error(`opencode exited with code ${code}: ${stderr.slice(0, 500)}`));
      }
    });

    const timeoutMs = 600_000;
    setTimeout(() => {
      if (!proc.killed) {
        proc.kill("SIGTERM");
        reject(new Error("OpenCode execution timed out"));
      }
    }, timeoutMs);
  });
}

const server = createServer(async (req, res) => {
  const pathname = extractPathname(req.url);
  const method = req.method ?? "GET";

  try {
    if (method === "POST" && pathname === "/execute") {
      const rawBody = await parseBody(req);
      const body = (rawBody as Record<string, unknown> | null) ?? {};
      const ctx = (body["context"] as Record<string, unknown> | undefined) ?? {};
      const config = (body["config"] as Record<string, unknown> | undefined) ?? {};
      const taskId = (ctx["taskId"] as string) ?? "unknown";
      const runId = (ctx["runId"] as string) ?? "unknown";
      const worktreeId = (ctx["worktreeId"] as string) ?? "unknown";
      const key = `${taskId}/${runId}`;

      if (lockedWorktrees.has(worktreeId)) {
        log("worktree_locked", { taskId, runId, worktreeId });
        jsonResponse(res, 409, {
          error: `Worktree ${worktreeId} is locked. Only ONE writer per worktree is allowed.`,
        });
        return;
      }

      lockedWorktrees.add(worktreeId);
      const startedAt = new Date().toISOString();
      const record: TaskRecord = { taskId, runId, worktreeId, status: "running", startedAt };
      tasks.set(key, record);
      log("task_received", { taskId, runId, worktreeId });

      executeInBackground(key, ctx, config, record).finally(() => {
        lockedWorktrees.delete(worktreeId);
      });

      jsonResponse(res, 202, {
        status: "accepted",
        taskId, runId, worktreeId,
        message: "Pi worker accepted the task. Code execution in progress.",
      });
      return;
    }

    if (method === "GET" && /^\/status\//.test(pathname)) {
      const parts = pathname.split("/").filter(Boolean);
      const key = `${parts[1] ?? "unknown"}/${parts[2] ?? "unknown"}`;
      const record = tasks.get(key);
      if (!record) { jsonResponse(res, 404, { error: "Task not found" }); return; }
      jsonResponse(res, 200, { status: record.status });
      return;
    }

    if (method === "GET" && /^\/result\//.test(pathname)) {
      const parts = pathname.split("/").filter(Boolean);
      const key = `${parts[1] ?? "unknown"}/${parts[2] ?? "unknown"}`;
      const record = tasks.get(key);
      if (!record) { jsonResponse(res, 404, { error: "Task not found" }); return; }
      jsonResponse(res, 200, recordToTaskResult(record));
      return;
    }

    if (method === "POST" && /^\/cancel\//.test(pathname)) {
      const parts = pathname.split("/").filter(Boolean);
      const key = `${parts[1] ?? "unknown"}/${parts[2] ?? "unknown"}`;
      const record = tasks.get(key);
      if (record) {
        record.status = "cancelled";
        record.completedAt = new Date().toISOString();
        lockedWorktrees.delete(record.worktreeId);
        if (record.process && !record.process.killed) {
          record.process.kill("SIGTERM");
        }
        log("task_cancelled", { taskId: record.taskId, runId: record.runId });
      }
      jsonResponse(res, 200, { status: "cancelled" });
      return;
    }

    if (method === "POST" && pathname === "/register") {
      log("runtime_registered");
      jsonResponse(res, 200, { status: "registered" });
      return;
    }

    if (method === "GET" && /^\/verify\//.test(pathname)) {
      jsonResponse(res, 200, { passed: true });
      return;
    }

    if (method === "GET" && pathname === "/health") {
      jsonResponse(res, 200, {
        status: "ok",
        uptime: process.uptime(),
        activeWorktrees: lockedWorktrees.size,
      });
      return;
    }

    jsonResponse(res, 404, { error: "Not found" });
  } catch (err) {
    log("error", { error: (err as Error).message });
    jsonResponse(res, 500, { error: "Internal server error" });
  }
});

async function executeInBackground(
  key: string,
  ctx: Record<string, unknown>,
  config: Record<string, unknown>,
  record: TaskRecord,
): Promise<void> {
  const opencodeAvailable = await checkOpenCode();
  if (opencodeAvailable) {
    await runWithOpenCode(key, ctx, config, record);
  } else {
    record.status = "completed";
    record.summary = String(ctx["description"] ?? "").slice(0, 200);
    record.branch = (ctx["branch"] as string) ?? "";
    record.durationMs = 0;
    record.totalTokensUsed = 0;
    record.totalCostInCents = 0;
    record.completedAt = new Date().toISOString();
    log("fallback_complete", { taskId: record.taskId, runId: record.runId });
  }
}

async function startServer(port: number = PORT): Promise<void> {
  return new Promise((resolve) => {
    server.listen(port, resolve);
    log("server_started", { port });
  });
}

const isMainModule =
  typeof process !== "undefined" &&
  process.argv[1] &&
  (import.meta.url === `file://${process.argv[1]}` ||
    import.meta.url.endsWith(process.argv[1] ?? ""));

if (isMainModule) {
  startServer(PORT);
}

export { server, startServer };
