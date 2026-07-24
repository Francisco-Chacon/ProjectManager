import { Injectable, NestMiddleware } from "@nestjs/common";
import { Request, Response, NextFunction } from "express";
import { getLogger, httpRequestDuration } from "@inverai/observability";

const SENSITIVE_HEADERS = new Set(["authorization", "cookie", "x-api-key", "proxy-authorization"]);

function sanitizeHeaders(headers: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(headers)) {
    out[key] = SENSITIVE_HEADERS.has(key.toLowerCase()) ? "[REDACTED]" : value;
  }
  return out;
}

const logger = getLogger();

@Injectable()
export class RequestLoggerMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    const start = Date.now();
    const correlationId = (req as any).correlationId ?? "unknown";
    const organizationId = (req as any).user?.organizationId ?? "unknown";

    res.on("finish", () => {
      const duration = Date.now() - start;

      httpRequestDuration
        .labels(
          organizationId,
          req.method,
          req.route?.path ?? req.originalUrl ?? req.url,
          String(res.statusCode),
        )
        .observe(duration / 1000);

      logger.info({
        method: req.method,
        url: req.originalUrl ?? req.url,
        statusCode: res.statusCode,
        durationMs: duration,
        correlationId,
        organizationId,
        contentLength: res.getHeader("content-length") ?? undefined,
        headers: sanitizeHeaders(req.headers as Record<string, unknown>),
      }, "request completed");
    });

    next();
  }
}
