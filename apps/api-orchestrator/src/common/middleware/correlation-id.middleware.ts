import { Injectable, NestMiddleware } from "@nestjs/common";
import { Request, Response, NextFunction } from "express";
import { randomUUID } from "crypto";

@Injectable()
export class CorrelationIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    const existing = req.headers["x-correlation-id"] as string | undefined;
    const id = existing ?? randomUUID();

    (req as any).correlationId = id;
    req.headers["x-correlation-id"] = id;
    res.setHeader("x-correlation-id", id);

    next();
  }
}
