import { describe, it, before, after } from "node:test";
import { strict as assert } from "node:assert";
import { request } from "node:http";

const TEST_PORT = 19091;

let server: import("node:http").Server;

async function startServerOnPort(port: number): Promise<import("node:http").Server> {
  const mod = await import("./index");
  mod.startServer(port);
  await new Promise<void>((resolve) => {
    mod.server.on("listening", resolve);
  });
  return mod.server;
}

function httpGet(path: string, port: number): Promise<{ status: number; body: unknown }> {
  return new Promise((resolve, reject) => {
    const req = request(`http://localhost:${port}${path}`, { method: "GET" }, (res) => {
      let data = "";
      res.on("data", (chunk: string) => (data += chunk));
      res.on("end", () => {
        try {
          resolve({ status: res.statusCode ?? 0, body: JSON.parse(data) });
        } catch {
          resolve({ status: res.statusCode ?? 0, body: data });
        }
      });
    });
    req.on("error", reject);
    req.end();
  });
}

function httpPost(path: string, body: unknown, port: number): Promise<{ status: number; body: unknown }> {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(body);
    const req = request(`http://localhost:${port}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(payload) },
    }, (res) => {
      let data = "";
      res.on("data", (chunk: string) => (data += chunk));
      res.on("end", () => {
        try {
          resolve({ status: res.statusCode ?? 0, body: JSON.parse(data) });
        } catch {
          resolve({ status: res.statusCode ?? 0, body: data });
        }
      });
    });
    req.on("error", reject);
    req.write(payload);
    req.end();
  });
}

void describe("Pi Worker HTTP server", () => {
  before(async () => {
    server = await startServerOnPort(TEST_PORT);
  });

  after(() => {
    server.close();
  });

  void it("GET /health returns ok", async () => {
    const res = await httpGet("/health", TEST_PORT);
    assert.strictEqual(res.status, 200);
    assert.strictEqual((res.body as Record<string, unknown>)["status"], "ok");
  });

  void it("POST /execute returns 202 and worktree lock", async () => {
    const res = await httpPost("/execute", {
      context: { taskId: "t1", runId: "r1", worktreeId: "wt1" },
      config: {},
    }, TEST_PORT);
    assert.strictEqual(res.status, 202);
    const body = res.body as Record<string, unknown>;
    assert.strictEqual(body["status"], "accepted");
    assert.strictEqual(body["worktreeId"], "wt1");
  });

  void it("POST /execute rejects duplicate worktree with 409", async () => {
    await httpPost("/execute", {
      context: { taskId: "t2", runId: "r2", worktreeId: "wt-lock-test" },
      config: {},
    }, TEST_PORT);
    const res = await httpPost("/execute", {
      context: { taskId: "t3", runId: "r3", worktreeId: "wt-lock-test" },
      config: {},
    }, TEST_PORT);
    assert.strictEqual(res.status, 409);
    const body = res.body as Record<string, unknown>;
    assert.ok((body["error"] as string).includes("locked"));
  });

  void it("GET /status returns status for a known task", async () => {
    await httpPost("/execute", {
      context: { taskId: "t4", runId: "r4", worktreeId: "wt4" },
      config: {},
    }, TEST_PORT);
    const res = await httpGet("/status/t4/r4", TEST_PORT);
    assert.strictEqual(res.status, 200);
    const body = res.body as Record<string, unknown>;
    assert.ok(["running", "completed", "failed"].includes(body["status"] as string));
  });

  void it("GET /status returns 404 for unknown task", async () => {
    const res = await httpGet("/status/nonexistent/unknown", TEST_PORT);
    assert.strictEqual(res.status, 404);
  });

  void it("POST /cancel marks task as cancelled", async () => {
    await httpPost("/execute", {
      context: { taskId: "t5", runId: "r5", worktreeId: "wt5" },
      config: {},
    }, TEST_PORT);
    const cancel = await httpPost("/cancel/t5/r5", {}, TEST_PORT);
    assert.strictEqual(cancel.status, 200);
    const body = cancel.body as Record<string, unknown>;
    assert.strictEqual(body["status"], "cancelled");
  });

  void it("POST /register returns registered", async () => {
    const res = await httpPost("/register", {}, TEST_PORT);
    assert.strictEqual(res.status, 200);
    const body = res.body as Record<string, unknown>;
    assert.strictEqual(body["status"], "registered");
  });

  void it("GET /verify/:runtime/:version returns passed", async () => {
    const res = await httpGet("/verify/opencode/1.0", TEST_PORT);
    assert.strictEqual(res.status, 200);
    const body = res.body as Record<string, unknown>;
    assert.strictEqual(body["passed"], true);
  });

  void it("returns 404 for unknown route", async () => {
    const res = await httpGet("/unknown", TEST_PORT);
    assert.strictEqual(res.status, 404);
  });
});
