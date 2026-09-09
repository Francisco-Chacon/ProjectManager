import { Controller, Get, Post, Patch, Delete, Param, Query, Body, Req } from "@nestjs/common";
import type { Request } from "express";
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
  async organizations(@Req() req: any, @Query("page") page?: string) {
    const user = req.user;
    const hasAll = user?.permissions?.includes("*:*");
    const where: any = hasAll ? {} : { id: user?.organizationId };
    const data = await this.prisma.organization.findMany(where ? { where } : undefined);
    return paginate(data, page);
  }

  @Post("organizations")
  async createOrganization(
    @CurrentUser("organizationId") orgId: string,
    @Body() body: { name: string; slug?: string; plan?: string; ownerEmail?: string },
  ) {
    const slug = body.slug || body.name.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
    const existing = await this.prisma.organization.findUnique({ where: { slug } });
    if (existing) return { ok: false, message: "Ya existe una organización con ese slug" };

    const org = await this.prisma.organization.create({
      data: { name: body.name, slug, plan: body.plan || "free", settings: {} },
    });
    return { ok: true, organization: org };
  }

  @Patch("organizations/:id")
  async updateOrganization(
    @Param("id") id: string,
    @Body() body: { name?: string; slug?: string; plan?: string },
  ) {
    await this.prisma.organization.update({ where: { id }, data: body });
    return { ok: true };
  }

  @Delete("organizations/:id")
  async deleteOrganization(@Param("id") id: string) {
    await this.prisma.organization.delete({ where: { id } }).catch(() => null);
    return { ok: true };
  }

  @Get("projects")
  async projects(@CurrentUser("organizationId") orgId: string, @Query("page") page?: string) {
    const data = await this.prisma.project.findMany({ where: { organizationId: orgId } });
    return paginate(data, page);
  }

  @Post("projects")
  async createProject(
    @CurrentUser("organizationId") orgId: string,
    @Body() body: { name: string; slug?: string; description?: string; organizationId?: string },
  ) {
    const targetOrgId = body.organizationId || orgId;
    const slug = body.slug || body.name.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
    const existing = await this.prisma.project.findFirst({ where: { slug, organizationId: targetOrgId } });
    if (existing) return { ok: false, message: "Ya existe un proyecto con ese slug" };

    const project = await this.prisma.project.create({
      data: { name: body.name, slug, description: body.description ?? "", organizationId: targetOrgId },
    });
    return { ok: true, project };
  }

  @Patch("projects/:id")
  async updateProject(
    @CurrentUser("organizationId") orgId: string,
    @Param("id") id: string,
    @Body() body: { name?: string; slug?: string; description?: string },
  ) {
    await this.prisma.project.updateMany({ where: { id, organizationId: orgId }, data: body });
    return { ok: true };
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

  @Delete("pull-requests/:id")
  @Permissions("pull_requests:eliminar")
  async deletePullRequest(@Param("id") id: string, @CurrentUser("organizationId") orgId: string) {
    const result = await this.prisma.pullRequest.deleteMany({
      where: { id, repository: { organizationId: orgId } },
    });
    if (result.count === 0) {
      return { deleted: false, id, error: "Pull request no encontrado" };
    }
    return { deleted: true, id };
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
