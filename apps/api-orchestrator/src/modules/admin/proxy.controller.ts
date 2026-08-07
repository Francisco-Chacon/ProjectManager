import { Controller, Get, Delete, Param, Query } from "@nestjs/common";
import { PrismaService } from "../../common/database/prisma.service";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Permissions } from "../../common/decorators/permissions.decorator";

@Controller()
@Permissions("admin_users:ver")
export class ProxyController {
  constructor(private readonly prisma: PrismaService) {}

  @Get("users")
  async users(@CurrentUser("organizationId") orgId: string, @Query("page") page?: string) {
    const data = await this.prisma.user.findMany({ where: { organizationId: orgId } });
    return paginate(data, page);
  }

  @Get("organizations")
  async organizations(@CurrentUser("organizationId") orgId: string, @Query("page") page?: string) {
    const data = await this.prisma.organization.findMany({ where: { id: orgId } });
    return paginate(data, page);
  }

  @Get("projects")
  async projects(@CurrentUser("organizationId") orgId: string, @Query("page") page?: string) {
    const data = await this.prisma.project.findMany({ where: { organizationId: orgId } });
    return paginate(data, page);
  }

  @Delete("projects/:id")
  async deleteProject(@CurrentUser("organizationId") orgId: string, @Param("id") id: string) {
    await this.prisma.project.deleteMany({ where: { id, organizationId: orgId } });
    return { ok: true };
  }

  @Get("components")
  async components(@Query("page") page?: string) {
    const data = await this.prisma.componentRegistry.findMany();
    return paginate(data, page);
  }

  @Get("repositories")
  async repositories(@CurrentUser("organizationId") orgId: string, @Query("page") page?: string) {
    const data = await this.prisma.repository.findMany({ where: { organizationId: orgId } });
    return paginate(data, page);
  }

  @Get("pull-requests")
  async pullRequests(@CurrentUser("organizationId") orgId: string, @Query("page") page?: string) {
    const data = await this.prisma.pullRequest.findMany({
      where: { repository: { organizationId: orgId } },
      orderBy: { createdAt: "desc" },
    }).catch(() => []);
    return paginate(data, page);
  }

  @Get("skills")
  async skills(@CurrentUser("organizationId") orgId: string, @Query("page") page?: string) {
    const data = await this.prisma.skill.findMany({ where: { organizationId: orgId } });
    return paginate(data, page);
  }
}

function paginate<T>(data: T[], page?: string) {
  const limit = 25;
  const currentPage = page ? parseInt(page) : 1;
  const total = data.length;
  const totalPages = Math.ceil(total / limit);
  const start = (currentPage - 1) * limit;
  const items = data.slice(start, start + limit);
  return { data: items, total, page: currentPage, totalPages };
}
