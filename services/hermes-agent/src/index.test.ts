import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { startServer, server } from "./index";

const TEST_PORT = 19092;
const BASE = `http://localhost:${TEST_PORT}`;

before(() => startServer(TEST_PORT));
after(() => server.close());

async function fetchJson(path: string, init?: RequestInit): Promise<{ status: number; body: unknown }> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  const body = await res.json() as unknown;
  return { status: res.status, body };
}

describe("Hermes Agent HTTP API", () => {
  it("GET /health returns 200 with status ok", async () => {
    const { status, body } = await fetchJson("/health");
    assert.equal(status, 200);
    assert.equal((body as Record<string, unknown>)["status"], "ok");
  });

  it("POST /execute returns 202 for a valid task", async () => {
    const { status, body } = await fetchJson("/execute", {
      method: "POST",
      body: JSON.stringify({
        context: { taskId: "t1", runId: "r1", description: "test" },
      }),
    });
    assert.equal(status, 202);
    assert.equal((body as Record<string, unknown>)["status"], "accepted");
  });

  it("POST /execute on same worktree returns 409 (lock)", async () => {
    const { status } = await fetchJson("/execute", {
      method: "POST",
      body: JSON.stringify({
        context: { taskId: "t1", runId: "r1", description: "test" },
      }),
    });
    assert.equal(status, 409);
  });

  it("GET /status/:taskId/:runId returns 200 with status string", async () => {
    const { status, body } = await fetchJson("/status/t1/r1");
    assert.equal(status, 200);
    assert.ok(typeof (body as Record<string, unknown>)["status"] === "string");
  });

  it("GET /status for unknown task returns 404", async () => {
    const { status } = await fetchJson("/status/unknown/unknown");
    assert.equal(status, 404);
  });

  it("POST /cancel/:taskId/:runId returns 200 with cancelled", async () => {
    const { status, body } = await fetchJson("/cancel/t1/r1", { method: "POST" });
    assert.equal(status, 200);
    assert.equal((body as Record<string, unknown>)["status"], "cancelled");
  });

  it("POST /register returns 200 with registered", async () => {
    const { status, body } = await fetchJson("/register", {
      method: "POST",
      body: JSON.stringify({ runtime: "hermes", version: "1.0.0" }),
    });
    assert.equal(status, 200);
    assert.equal((body as Record<string, unknown>)["status"], "registered");
  });

  it("GET /verify/:runtime/:version returns 200 with passed:true", async () => {
    const { status, body } = await fetchJson("/verify/hermes/1.0.0");
    assert.equal(status, 200);
    assert.equal((body as Record<string, unknown>)["passed"], true);
  });

  it("Unknown route returns 404", async () => {
    const { status } = await fetchJson("/not-a-route");
    assert.equal(status, 404);
  });
});
