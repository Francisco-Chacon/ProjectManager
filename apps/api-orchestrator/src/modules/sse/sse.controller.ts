import { Controller, Get, Param, Res, Logger } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { SkipThrottle } from "@nestjs/throttler";
import { Response } from "express";
import { EventService } from "../task-orchestrator/event.service";
import { Public } from "../../common/decorators/public.decorator";

@ApiTags("SSE")
@SkipThrottle()
@Controller("sse")
export class SSEController {
  private readonly logger = new Logger(SSEController.name);

  constructor(private readonly events: EventService) {}

  @Public()
  @Get("tasks/:taskId")
  taskStatus(@Param("taskId") taskId: string, @Res() res: Response) {
    try {
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
        "Access-Control-Allow-Origin": "*",
      });

      const subscription = this.events.on(taskId, (event) => {
        try {
          res.write(`data: ${JSON.stringify(event)}\n\n`);
        } catch (writeErr) {
          this.logger.warn(`SSE write failed for task ${taskId}: ${String(writeErr)}`);
        }
        if (
          event.status === "success" ||
          event.status === "failed" ||
          event.status === "cancelled"
        ) {
          setTimeout(() => subscription.unsubscribe(), 100);
        }
      });

      res.on("close", () => {
        subscription.unsubscribe();
        res.end();
      });
    } catch (err) {
      this.logger.error(
        { taskId, message: err instanceof Error ? err.message : String(err) },
        "SSE handler error",
      );
      if (!res.headersSent) {
        res.status(500).json({ error: true, message: "SSE stream error" });
      } else {
        res.end();
      }
    }
  }
}
