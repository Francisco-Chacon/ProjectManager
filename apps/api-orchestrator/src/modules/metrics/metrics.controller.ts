import { Controller, Get, Res } from "@nestjs/common";
import { ApiTags, ApiOperation } from "@nestjs/swagger";
import { SkipThrottle } from "@nestjs/throttler";
import { Public } from "../../common/decorators/public.decorator";
import { Response } from "express";
import { getMetricsRegistry } from "@inverai/observability";

@ApiTags("Metrics")
@Controller()
@SkipThrottle()
export class MetricsController {
  @Get("metrics")
  @Public()
  @ApiOperation({ summary: "Prometheus metrics endpoint" })
  async getMetrics(@Res() res: Response): Promise<void> {
    const register = getMetricsRegistry();
    const metrics = await register.metrics();
    res.setHeader("Content-Type", register.contentType);
    res.end(metrics);
  }
}
