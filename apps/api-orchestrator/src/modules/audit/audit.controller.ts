import { Controller, Get, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { PrismaService } from "../../common/database/prisma.service";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Permissions } from "../../common/decorators/permissions.decorator";

@ApiTags("Audit")
@Controller("audit")
export class AuditController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Permissions("admin_audit:ver")
  async findAll(@CurrentUser("organizationId") orgId: string) {
    return this.prisma.auditEvent.findMany({
      where: { organizationId: orgId },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
  }

  @Get("events")
  @Permissions("admin_audit:ver")
  async getEvents(
    @CurrentUser("organizationId") orgId: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    const take = limit ? parseInt(limit) : 25;
    const skip = page ? (parseInt(page) - 1) * take : 0;
    const [data, total] = await Promise.all([
      this.prisma.auditEvent.findMany({
        where: { organizationId: orgId },
        orderBy: { createdAt: "desc" },
        skip,
        take,
      }),
      this.prisma.auditEvent.count({ where: { organizationId: orgId } }),
    ]);
    return { data, total, page: page ? parseInt(page) : 1, limit: take };
  }
}
