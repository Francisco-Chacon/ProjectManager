import { Controller, Get, Res, Req } from "@nestjs/common";
import { ApiTags, ApiOperation } from "@nestjs/swagger";
import { SkipThrottle } from "@nestjs/throttler";
import { Public } from "../../common/decorators/public.decorator";
import { Request, Response } from "express";
import { getMetricsRegistry } from "@inverai/observability";
import { UnauthorizedException } from "@nestjs/common";

const PROMETHEUS_SCRAPE_SECRET = process.env.PROMETHEUS_SCRAPE_SECRET;

@ApiTags("Metrics")
@Controller()
@SkipThrottle()
export class MetricsController {
  @Get("metrics")
  @Public()
  @ApiOperation({ summary: "Prometheus metrics endpoint" })
  async getMetrics(@Req() req: Request, @Res() res: Response): Promise<void> {
    const requestUser = (req as unknown as Record<string, unknown>).user;
    const isAuthenticatedUser = !!requestUser;
    const authHeader = req.headers["authorization"] ?? "";
    const hasScrapeSecret =
      PROMETHEUS_SCRAPE_SECRET &&
      (req.headers["x-prometheus-scrape-secret"] === PROMETHEUS_SCRAPE_SECRET ||
        authHeader === `Bearer ${PROMETHEUS_SCRAPE_SECRET}`);

    if (!isAuthenticatedUser && !hasScrapeSecret) {
      throw new UnauthorizedException(
        "Metrics endpoint requires authentication or scrape secret",
      );
    }

    const register = getMetricsRegistry();
    const metrics = await register.metrics();
    res.setHeader("Content-Type", register.contentType);
    res.end(metrics);
  }
}
