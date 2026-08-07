import { Controller, Get, HttpException, HttpStatus, Logger } from "@nestjs/common";
import { ApiTags, ApiOperation } from "@nestjs/swagger";
import { SkipThrottle } from "@nestjs/throttler";
import { PrismaService } from "../common/database/prisma.service";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Public } from "../common/decorators/public.decorator";

@ApiTags("Health")
@Controller()
@SkipThrottle()
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(private readonly prisma: PrismaService) {}

  @Get("health")
  @Public()
  @ApiOperation({ summary: "Liveness check" })
  check() {
    try {
      return { status: "ok", timestamp: new Date().toISOString(), uptime: process.uptime(), version: "0.0.1" };
    } catch (err) {
      this.logger.error("Health check failed", err as Error);
      throw err;
    }
  }

  @Get("ready")
  @Public()
  @ApiOperation({ summary: "Readiness check (dependencies)" })
  async ready() {
    const checks = await Promise.allSettled([
      this.prisma.$queryRawUnsafe("SELECT 1").then(() => ({ name: "postgresql", status: "ok" })),
      fetchRedis().then(() => ({ name: "redis", status: "ok" })).catch(() => ({ name: "redis", status: "unavailable" })),
    ]);

    const dependencies = checks.map(c => c.status === "fulfilled" ? c.value : { name: "unknown", status: "unreachable" });
    const allOk = dependencies.every(d => d.status === "ok");

    if (!allOk) {
      throw new HttpException({ status: "degraded", timestamp: new Date().toISOString(), dependencies }, HttpStatus.SERVICE_UNAVAILABLE);
    }

    return { status: "ok", timestamp: new Date().toISOString(), dependencies };
  }

  @Get("dashboard")
  @ApiOperation({ summary: "Dashboard stats" })
  async dashboard(@CurrentUser("organizationId") orgId: string) {
    const [conversations, requirements, tasks, pullRequests] = await Promise.all([
      this.prisma.conversation.count({ where: { organizationId: orgId, status: "active" } }),
      this.prisma.requirement.count({ where: { organizationId: orgId } }),
      this.prisma.task.count({ where: { organizationId: orgId } }),
      this.prisma.pullRequest.count({ where: { repository: { organizationId: orgId } } }).catch(() => 0),
    ]);
    return { conversations, requirements, tasks, pullRequests };
  }

  @Get("pull-requests")
  @ApiOperation({ summary: "List pull requests" })
  async pullRequests(@CurrentUser("organizationId") orgId: string) {
    try {
      return this.prisma.pullRequest.findMany({
        where: { repository: { organizationId: orgId } },
        orderBy: { createdAt: "desc" },
      });
    } catch {
      return [];
    }
  }
}

async function fetchRedis(): Promise<void> {
  const url = process.env["REDIS_URL"];
  if (!url) throw new Error("REDIS_URL not configured");
  const { hostname, port } = new URL(url);
  const { connect } = await import("net");
  const socket = connect(Number(port) || 6379, hostname);
  await new Promise<void>((resolve, reject) => {
    socket.once("connect", () => { socket.destroy(); resolve(); });
    socket.once("error", reject);
    setTimeout(() => { socket.destroy(); reject(new Error("timeout")); }, 2_000);
  });
}
