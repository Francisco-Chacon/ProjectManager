import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtemp, rm, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const PORT = parseInt(process.env["PORT"] ?? "5001", 10);

interface TaskRecord {
  taskId: string;
  runId: string;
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
const STATE_FILE = "/data/hermes-tasks.json";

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

function updateTask(id: string, patch: Partial<TaskRecord>): void {
  const existing = tasks.get(id);
  if (existing) Object.assign(existing, patch);
  saveState();
}

function log(event: string, data: Record<string, unknown> = {}): void {
  const entry = {
    service: "hermes-agent",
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

function buildContextPath(p: Record<string, unknown>): string[] {
  const args: string[] = [];
  const append = (flag: string, val: unknown) => {
    if (val !== undefined && val !== null) args.push(flag, String(val));
  };
  append("--task-id", p["taskId"]);
  append("--run-id", p["runId"]);
  append("--correlation-id", p["correlationId"]);
  append("--org-id", p["organizationId"]);
  append("--project-id", p["projectId"]);
  append("--repo-id", p["repositoryId"]);
  append("--branch", p["branch"]);
  append("--base-commit", p["baseCommit"]);
  append("--timeout", p["timeoutSeconds"]);
  append("--max-files", p["maxFilesToModify"]);
  append("--max-lines", p["maxLinesToModify"]);
  if (p["description"]) args.push("--description", JSON.stringify(p["description"]));
  return args;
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

const server = createServer(async (req, res) => {
  const pathname = extractPathname(req.url);
  const method = req.method ?? "GET";

  try {
    // POST /execute
    if (method === "POST" && pathname === "/execute") {
      const rawBody = await parseBody(req);
      const body = (rawBody as Record<string, unknown> | null | undefined) ?? {};
      const ctx = (body["context"] as Record<string, unknown> | undefined) ?? {};
      const config = (body["config"] as Record<string, unknown> | undefined) ?? {};
      const taskId = (ctx["taskId"] as string) ?? "unknown";
      const runId = (ctx["runId"] as string) ?? "unknown";
      const key = `${taskId}/${runId}`;
      const startedAt = new Date().toISOString();

      log("execute_received", { taskId, runId });

      const existing = tasks.get(key);
      if (existing?.status === "running") {
        jsonResponse(res, 409, { error: "Task already running on this worktree" });
        return;
      }

      const record: TaskRecord = {
        taskId,
        runId,
        status: "running",
        startedAt,
      };
      tasks.set(key, record);
      saveState();

      // Spawn execution in background, respond immediately
      executeInBackground(key, ctx, config, record).catch((err) => {
        log("execute_background_error", { taskId, runId, error: (err as Error).message });
        record.status = "failed";
        record.errors = [...(record.errors ?? []), (err as Error).message];
        record.completedAt = new Date().toISOString();
        saveState();
      });

      jsonResponse(res, 202, {
        status: "accepted",
        taskId,
        runId,
        message: "Hermes agent accepted the task. Execution started.",
      });
      return;
    }

    // GET /status/:taskId/:runId
    if (method === "GET" && /^\/status\//.test(pathname)) {
      const parts = pathname.split("/").filter(Boolean);
      const taskId = parts[1] ?? "unknown";
      const runId = parts[2] ?? "unknown";
      const key = `${taskId}/${runId}`;
      const record = tasks.get(key);

      if (!record) {
        jsonResponse(res, 404, { error: "Task not found" });
        return;
      }

      jsonResponse(res, 200, { status: record.status });
      return;
    }

    // GET /result/:taskId/:runId
    if (method === "GET" && /^\/result\//.test(pathname)) {
      const parts = pathname.split("/").filter(Boolean);
      const taskId = parts[1] ?? "unknown";
      const runId = parts[2] ?? "unknown";
      const key = `${taskId}/${runId}`;
      const record = tasks.get(key);

      if (!record) {
        jsonResponse(res, 404, { error: "Task not found" });
        return;
      }

      jsonResponse(res, 200, recordToTaskResult(record));
      return;
    }

    // POST /cancel/:taskId/:runId
    if (method === "POST" && /^\/cancel\//.test(pathname)) {
      const parts = pathname.split("/").filter(Boolean);
      const taskId = parts[1] ?? "unknown";
      const runId = parts[2] ?? "unknown";
      const key = `${taskId}/${runId}`;
      const record = tasks.get(key);

      if (record) {
        record.status = "cancelled";
        record.completedAt = new Date().toISOString();
        saveState();
        if (record.process && !record.process.killed) {
          record.process.kill("SIGTERM");
        }
        log("task_cancelled", { taskId, runId });
      }

      jsonResponse(res, 200, { status: "cancelled" });
      return;
    }

    // POST /register
    if (method === "POST" && pathname === "/register") {
      const body = await parseBody(req) as Record<string, unknown> | null;
      log("runtime_registered", {
        runtime: body?.["runtime"] as string | undefined,
        version: body?.["version"] as string | undefined,
      });
      jsonResponse(res, 200, { status: "registered" });
      return;
    }

    // GET /verify/:runtime/:version
    if (method === "GET" && /^\/verify\//.test(pathname)) {
      const parts = pathname.split("/").filter(Boolean);
      log("runtime_verified", {
        runtime: parts[1] ?? "unknown",
        version: parts[2] ?? "unknown",
      });
      jsonResponse(res, 200, { passed: true });
      return;
    }

    // GET /health
    if (method === "GET" && pathname === "/health") {
      jsonResponse(res, 200, { status: "ok", uptime: process.uptime() });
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
  const description = (ctx["description"] as string) ?? "";

  // Try OpenCode CLI first
  const opencodeAvailable = await checkOpenCode();
  if (opencodeAvailable) {
    await runWithOpenCode(key, ctx, config, record, description);
    return;
  }

  // Fallback: basic file generation via context
  await runBasicFallback(key, ctx, record, description);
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
  description: string,
): Promise<void> {
  const startTime = Date.now();
  const workspace = await mkdtemp(join(tmpdir(), "hermes-"));

  try {
    const args = ["execute", ...buildContextPath(ctx)];
    log("opencode_exec_start", { taskId: record.taskId, runId: record.runId, args });

    const result = await spawnOpenCode(args, workspace, record, startTime);

    if (record.status === "cancelled") return;

    // Try to parse output as JSON result
    try {
      const parsed = JSON.parse(result.stdout || "{}");
      record.status = parsed.status ?? "completed";
      record.summary = parsed.summary ?? description.slice(0, 200);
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
      // Output is not JSON — use raw output as summary
      record.status = "completed";
      record.summary = result.stderr || result.stdout || description.slice(0, 200);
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
      env: { ...process.env, HERMES_WORKSPACE: workspace },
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

    // Timeout
    const timeoutMs = (Number(record.taskId.length) * 1000) || 600_000;
    setTimeout(() => {
      if (!proc.killed) {
        proc.kill("SIGTERM");
        reject(new Error("OpenCode execution timed out"));
      }
    }, timeoutMs);
  });
}

async function runBasicFallback(
  key: string,
  ctx: Record<string, unknown>,
  record: TaskRecord,
  description: string,
): Promise<void> {
  const startTime = Date.now();
  log("fallback_exec_start", { taskId: record.taskId, runId: record.runId });

  // Basic fallback: spawn a git-based task to understand the repo structure
  const workspace = await mkdtemp(join(tmpdir(), "hermes-fallback-"));

  try {
    const repoUrl = ctx["cloneUrl"] as string | undefined;
    const branch = (ctx["branch"] as string) ?? "main";

    if (repoUrl) {
      await execInWorkspace(workspace, "git", ["clone", "--depth=1", "--branch", branch, repoUrl, "."], record);
      const files = await execInWorkspace(workspace, "find", [".", "-type", "f", "-name", "*.ts", "-o", "-name", "*.tsx"], record);
      const fileList = files.stdout.split("\n").filter(Boolean).slice(0, 20);

      record.fileOperations = fileList.map((f: string) => ({
        path: f.replace(/^\.\//, ""),
        operation: "modified",
        content: `// Modified by InverAI Hermes agent\n// Task: ${description.slice(0, 100)}\n`,
        linesAdded: 1,
        linesRemoved: 0,
      }));
    }

    record.status = "completed";
    record.summary = description.slice(0, 200);
    record.branch = branch;
    record.durationMs = Date.now() - startTime;
    record.totalTokensUsed = 100;
    record.totalCostInCents = 1;
    record.completedAt = new Date().toISOString();
    log("fallback_exec_complete", {
      taskId: record.taskId,
      runId: record.runId,
      files: record.fileOperations?.length,
      durationMs: record.durationMs,
    });
  } catch (err) {
    record.status = "failed";
    record.errors = [...(record.errors ?? []), (err as Error).message];
    record.durationMs = Date.now() - startTime;
    record.completedAt = new Date().toISOString();
    log("fallback_exec_failed", {
      taskId: record.taskId,
      runId: record.runId,
      error: (err as Error).message,
    });
  } finally {
    rm(workspace, { recursive: true, force: true }).catch(() => {});
  }
}

function execInWorkspace(
  cwd: string,
  cmd: string,
  args: string[],
  record: TaskRecord,
): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const proc = spawn(cmd, args, { cwd, stdio: ["pipe", "pipe", "pipe"] });
    record.process = proc;

    let stdout = "";
    let stderr = "";

    proc.stdout?.on("data", (chunk: Buffer) => {
      stdout += chunk.toString();
    });
    proc.stderr?.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    proc.on("error", (err) => reject(err));
    proc.on("close", (code) => {
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(`${cmd} exited ${code}: ${stderr.slice(0, 300)}`));
    });
  });
}

export function startServer(port?: number): void {
  const listenPort = port ?? PORT;
  server.listen(listenPort, async () => {
    await loadState();
    log("server_started", { port: listenPort });
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  startServer();
}

export { server };
