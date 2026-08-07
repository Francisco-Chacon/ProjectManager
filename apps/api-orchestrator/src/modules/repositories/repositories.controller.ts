import { Controller, Get, Post, Delete, Param, Body } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { RepositoriesService } from "./repositories.service";
import { PrismaService } from "../../common/database/prisma.service";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Permissions } from "../../common/decorators/permissions.decorator";

@ApiTags("Repositories")
@Controller("repositories")
export class RepositoriesController {
  constructor(
    private readonly service: RepositoriesService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  async findAll(@CurrentUser("organizationId") orgId: string) {
    return this.service.findAll(orgId);
  }

  @Get(":id")
  async findOne(@Param("id") id: string, @CurrentUser("organizationId") orgId: string) {
    return this.service.findOne(id, orgId);
  }

  @Get(":id/permissions")
  async getPermissions(@Param("id") id: string) {
    const perms = await this.prisma.userRepository.findMany({
      where: { repositoryId: id },
      include: { user: { select: { id: true, email: true, name: true } } },
    });
    return perms.map((p) => ({
      id: p.id,
      userId: p.userId,
      userEmail: p.user.email,
      userName: p.user.name,
      permission: p.permission,
    }));
  }

  @Post(":id/permissions")
  @Permissions("admin_repositories:ver")
  async addPermission(
    @Param("id") repoId: string,
    @Body() body: { userId: string; role?: string; permission?: string },
    @CurrentUser() currentUser: Record<string, unknown>,
  ) {
    const permission = body.role || body.permission || "read";
    const existing = await this.prisma.userRepository.findFirst({
      where: { userId: body.userId, repositoryId: repoId },
    });
    if (existing) {
      const updated = await this.prisma.userRepository.update({
        where: { id: existing.id },
        data: { permission },
      });
      return updated;
    }
    const created = await this.prisma.userRepository.create({
      data: {
        userId: body.userId,
        repositoryId: repoId,
        permission,
        createdBy: currentUser["sub"] as string,
      },
    });
    return created;
  }

  @Delete(":id/permissions/:permId")
  @Permissions("admin_repositories:ver")
  async removePermission(@Param("permId") permId: string) {
    await this.prisma.userRepository.delete({ where: { id: permId } });
    return { ok: true };
  }

  @Delete(":id")
  async remove(@Param("id") id: string, @CurrentUser("organizationId") orgId: string) {
    await this.service.remove(id, orgId);
    return { ok: true };
  }
}
