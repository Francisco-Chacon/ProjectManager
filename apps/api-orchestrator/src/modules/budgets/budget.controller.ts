import { Controller, Get, Post, Patch, Delete, Body, Param } from "@nestjs/common";
import { ApiTags, ApiOperation } from "@nestjs/swagger";
import { BudgetService } from "./budget.service";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Permissions } from "../../common/decorators/permissions.decorator";
import { CreateBudgetDto, UpdateBudgetDto } from "./dto/create-budget.dto";

@ApiTags("Budgets")
@Controller("budgets")
@Permissions("admin_budgets:ver")
export class BudgetController {
  constructor(private readonly budgetService: BudgetService) {}

  @Post()
  @ApiOperation({ summary: "Create a budget" })
  create(
    @CurrentUser("organizationId") orgId: string,
    @Body() dto: CreateBudgetDto,
  ) {
    return this.budgetService.create(orgId, dto.name, dto.amount, dto.period);
  }

  @Get()
  @ApiOperation({ summary: "List all budgets" })
  findAll(@CurrentUser("organizationId") orgId: string) {
    return this.budgetService.findAll(orgId);
  }

  @Get(":id")
  @ApiOperation({ summary: "Get a budget by ID" })
  findOne(
    @Param("id") id: string,
    @CurrentUser("organizationId") orgId: string,
  ) {
    return this.budgetService.findOne(id, orgId);
  }

  @Patch(":id")
  @ApiOperation({ summary: "Update a budget" })
  update(
    @Param("id") id: string,
    @CurrentUser("organizationId") orgId: string,
    @Body() dto: UpdateBudgetDto,
  ) {
    return this.budgetService.update(id, orgId, dto as Record<string, unknown>);
  }

  @Delete(":id")
  @ApiOperation({ summary: "Archive a budget" })
  remove(
    @Param("id") id: string,
    @CurrentUser("organizationId") orgId: string,
  ) {
    return this.budgetService.remove(id, orgId);
  }

  @Post("check")
  @ApiOperation({ summary: "Check if amount fits in active budgets" })
  check(
    @CurrentUser("organizationId") orgId: string,
    @Body() body: { amount: number },
  ) {
    return this.budgetService.checkBudget(orgId, body.amount);
  }
}
