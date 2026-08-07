import { Controller, Get, Post, Patch, Param, Body, Query } from "@nestjs/common";
import { ApiTags, ApiOperation } from "@nestjs/swagger";
import { PrismaService } from "../../common/database/prisma.service";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Permissions } from "../../common/decorators/permissions.decorator";

@ApiTags("User Budgets")
@Controller("budgets/user")
export class UserBudgetController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: "List user budgets for org" })
  @Permissions("admin_budgets:ver")
  async list(@CurrentUser("organizationId") orgId: string) {
    return this.prisma.budget.findMany({
      where: { organizationId: orgId, userId: { not: null } },
      include: { organization: false },
      orderBy: { createdAt: "desc" },
    });
  }

  @Get(":userId")
  @ApiOperation({ summary: "Get budget for a specific user" })
  async getUserBudget(
    @Param("userId") userId: string,
    @CurrentUser("organizationId") orgId: string,
  ) {
    return this.prisma.budget.findMany({
      where: { organizationId: orgId, userId },
    });
  }

  @Post()
  @Permissions("admin_budgets:ver")
  @ApiOperation({ summary: "Set a user budget limit" })
  async createUserBudget(
    @CurrentUser() currentUser: Record<string, unknown>,
    @Body() body: { userId: string; amount: number; period: string },
  ) {
    const orgId = currentUser["organizationId"] as string;
    return this.prisma.budget.create({
      data: {
        organizationId: orgId,
        userId: body.userId,
        name: `User budget - ${body.userId}`,
        amount: body.amount,
        period: body.period,
      },
    });
  }

  @Patch(":id")
  @Permissions("admin_budgets:ver")
  @ApiOperation({ summary: "Update user budget" })
  async update(
    @Param("id") id: string,
    @CurrentUser("organizationId") orgId: string,
    @Body() body: { amount?: number; period?: string; status?: string },
  ) {
    return this.prisma.budget.updateMany({
      where: { id, organizationId: orgId },
      data: body,
    });
  }
}
