import http from "node:http";
import { OpenCodeRuntimeService } from "./runtime.service.js";

const PORT = parseInt(process.env["PORT"] ?? "7070", 10);

const dockerHost = process.env["DOCKER_HOST"];
const dockerOptions = dockerHost
  ? { host: dockerHost.replace(/^tcp:\/\//, "").replace(/:(\d+)$/, ""), port: parseInt(dockerHost.match(/:(\d+)$/)?.[1] ?? "2375", 10) }
  : undefined;

const runtime = new OpenCodeRuntimeService(dockerOptions);

function json(res: http.ServerResponse, status: number, data: unknown): void {
  if (res.headersSent) return;
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(data));
}

async function readBody(req: http.IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf-8"));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
  const path = url.pathname;

  try {
    if (req.method === "GET" && path === "/health") {
      json(res, 200, runtime.health());
      return;
    }

    if (req.method === "POST" && path === "/execute") {
      const body = (await readBody(req)) as Record<string, unknown>;
      const context = (body["context"] as Record<string, unknown> | undefined) ?? {};

      // Disparar en background y responder rápido (202). El orquestador
      // consulta /result/:taskId/:runId para obtener el resultado al final.
      runtime.execute(
        String(body["taskId"] ?? ""),
        String(body["runId"] ?? ""),
        String(body["correlationId"] ?? ""),
        String(body["command"] ?? ""),
        String(body["workspacePath"] ?? "/workspace"),
        (body["environmentVariables"] as Record<string, string>) ?? {},
        Number(body["timeoutSeconds"] ?? 300),
        context,
      ).catch((err) => {
        console.error(JSON.stringify({ service: "opencode-runtime", event: "execute_background_error", error: err instanceof Error ? err.message : String(err) }));
      });

      json(res, 202, { ok: true, started: true, taskId: body["taskId"] ?? "", runId: body["runId"] ?? "" });
      return;
    }

    if (req.method === "GET" && path.startsWith("/status/")) {
      const parts = path.split("/");
      const taskId = parts[2] ?? "";
      const runId = parts[3] ?? "";
      const result = await runtime.getStatus(taskId, runId);
      json(res, 200, result);
      return;
    }

    if (req.method === "GET" && path.startsWith("/result/")) {
      const parts = path.split("/");
      const taskId = parts[2] ?? "";
      const runId = parts[3] ?? "";
      const result = await runtime.getResult(taskId, runId);
      json(res, 200, result);
      return;
    }

    if (req.method === "POST" && path.startsWith("/cancel/")) {
      const parts = path.split("/");
      const taskId = parts[2] ?? "";
      const runId = parts[3] ?? "";
      const result = await runtime.cancel(taskId, runId);
      json(res, result["cancelled"] ? 200 : 404, result);
      return;
    }

    if (req.method === "POST" && path === "/register") {
      const body = (await readBody(req)) as Record<string, unknown>;
      const result = await runtime.register(body);
      json(res, 200, result);
      return;
    }

    if (req.method === "GET" && path.startsWith("/verify/")) {
      const parts = path.split("/");
      const agentRuntime = decodeURIComponent(parts[2] ?? "");
      const version = decodeURIComponent(parts[3] ?? "");
      const result = await runtime.verify(agentRuntime, version);
      json(res, 200, result);
      return;
    }

    json(res, 404, { error: `Not found: ${req.method} ${path}` });
  } catch (err) {
    json(res, 500, { error: (err as Error).message });
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(
    JSON.stringify({
      level: "info",
      msg: `OpenCode runtime listening on port ${PORT}`,
      port: PORT,
      dockerHost: dockerHost ?? "unix:///var/run/docker.sock",
    }),
  );
});
