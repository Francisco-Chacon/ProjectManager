import { Controller, Get, Post, Query, UseInterceptors } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { CacheInterceptor, CacheTTL } from "@nestjs/cache-manager";
import { InjectQueue } from "@nestjs/bullmq";
import { Queue } from "bullmq";
import { AdminService } from "./admin.service";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Permissions } from "../../common/decorators/permissions.decorator";

@ApiTags("Admin")
@Controller("admin")
@UseInterceptors(CacheInterceptor)
@CacheTTL(30)
@Permissions("admin_users:ver")
export class AdminController {
  constructor(
    private readonly service: AdminService,
    @InjectQueue("skillopt-generation") private readonly skilloptQueue: Queue,
  ) {}

  @Get("users")
  async listUsers(@CurrentUser("organizationId") orgId: string) {
    return this.service.listUsers(orgId);
  }

  @Get("projects")
  async listProjects(@CurrentUser("organizationId") orgId: string) {
    return this.service.listProjects(orgId);
  }

  @Get("repositories")
  async listRepositories(@CurrentUser("organizationId") orgId: string) {
    return this.service.listRepositories(orgId);
  }

  @Get("skills")
  async listSkills(@CurrentUser("organizationId") orgId: string) {
    return this.service.listSkills(orgId);
  }

  @Get("audit")
  async listAudit(
    @CurrentUser("organizationId") orgId: string,
    @Query() query: { action?: string; limit?: string },
  ) {
    return this.service.listAudit(orgId, {
      action: query.action,
      limit: query.limit ? parseInt(query.limit) : undefined,
    });
  }

  @Get("providers")
  async listProviders(@CurrentUser("organizationId") orgId: string) {
    return this.service.listProviders(orgId);
  }

  @Get("budgets")
  async listBudgets(@CurrentUser("organizationId") orgId: string) {
    return this.service.listBudgets(orgId);
  }

  @Post("skillopt/run")
  async runSkillOpt(
    @CurrentUser("organizationId") orgId: string,
    @CurrentUser("id") userId: string,
  ) {
    const job = await this.skilloptQueue.add("skillopt-generation", {
      organizationId: orgId,
      triggeredBy: userId,
    });

    return { jobId: job.id, status: "queued" };
  }
}
