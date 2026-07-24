import { Controller, Get, Query, UseInterceptors } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { CacheInterceptor, CacheTTL } from "@nestjs/cache-manager";
import { AdminService } from "./admin.service";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Roles } from "../../common/decorators/roles.decorator";

@ApiTags("Admin")
@Controller("admin")
@UseInterceptors(CacheInterceptor)
@CacheTTL(30)
@Roles("Administrador", "Root")
export class AdminController {
  constructor(private readonly service: AdminService) {}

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
}
