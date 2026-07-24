import { Controller, Get, Param, Res } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Response } from "express";
import { EventService } from "../task-orchestrator/event.service";
import { Public } from "../../common/decorators/public.decorator";

@ApiTags("SSE")
@Controller("sse")
export class SSEController {
  constructor(private readonly events: EventService) {}

  @Public()
  @Get("tasks/:taskId")
  taskStatus(@Param("taskId") taskId: string, @Res() res: Response) {
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });

    const subscription = this.events.on(taskId, (event) => {
      res.write(`data: ${JSON.stringify(event)}\n\n`);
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
  }
}
