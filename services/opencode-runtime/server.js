import http from "node:http";

const PORT = parseInt(process.env["PORT"] ?? "7070", 10);
const STUB_MESSAGE = "OpenCode runtime stub — implementación real pendiente. Ver docs/architecture/agent-flow.md";

const RESOURCE_NOT_AVAILABLE = JSON.stringify({
  status: "unavailable",
  message: STUB_MESSAGE,
});

function sendJson(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const path = url.pathname;

  if (path === "/health" && req.method === "GET") {
    sendJson(res, 200, { status: "ok", stub: true });
    return;
  }

  if (path === "/execute" && req.method === "POST") {
    sendJson(res, 404, { error: RESOURCE_NOT_AVAILABLE });
    return;
  }

  if (path.startsWith("/status/") && req.method === "GET") {
    sendJson(res, 200, { status: "stub" });
    return;
  }

  if (path.startsWith("/cancel/") && req.method === "POST") {
    sendJson(res, 200, { cancelled: true, stub: true });
    return;
  }

  if (path === "/register" && req.method === "POST") {
    sendJson(res, 200, { registered: true, stub: true });
    return;
  }

  if (path.startsWith("/verify/") && req.method === "GET") {
    sendJson(res, 200, { passed: false, stub: true });
    return;
  }

  sendJson(res, 404, { error: `Not found: ${req.method} ${path}` });
});

server.listen(PORT, () => {
  console.log(
    JSON.stringify({
      level: "warn",
      msg: `OpenCode runtime STUB listening on port ${PORT}. Replace with real runtime for agent execution.`,
      port: PORT,
      stub: true,
    }),
  );
});
