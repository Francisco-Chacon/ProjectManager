import { Controller, Get, Post, Patch, Delete, Param, Body, HttpCode, HttpStatus, ForbiddenException, Query } from "@nestjs/common";
import { InjectQueue } from "@nestjs/bullmq";
import { Queue } from "bullmq";
import { ApiTags, ApiOperation } from "@nestjs/swagger";
import { TaskService } from "./task.service";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Permissions } from "../../common/decorators/permissions.decorator";
import { CreateTaskDto } from "./dto/create-task.dto";
import { PrismaService } from "../../common/database/prisma.service";
import { UserRepositoryService } from "../user-repositories/user-repository.service";
import { NotificationService } from "../notifications/notification.service";
import { BudgetService } from "../budgets/budget.service";

const DEFAULT_ESTIMATED_COST_CENTS = 500;

@ApiTags("Tasks")
@Controller("tasks")
export class TaskController {
  constructor(
    private readonly taskService: TaskService,
    private readonly prisma: PrismaService,
    private readonly userRepoService: UserRepositoryService,
    private readonly notificationService: NotificationService,
    private readonly budgetService: BudgetService,
    @InjectQueue("task-execution") private readonly taskQueue: Queue,
  ) {}

  @Post()
  @ApiOperation({ summary: "Create a new task (starts in pending_approval)" })
  @Permissions("tasks:ver")
  async create(
    @CurrentUser() currentUser: Record<string, unknown>,
    @Body() dto: CreateTaskDto,
  ) {
    const orgId = currentUser["organizationId"] as string;
    const userId = currentUser["sub"] as string;

    await this.userRepoService.assertAccess(userId, dto.repositoryId, "write");

    const task = await this.taskService.create(
      orgId,
      dto.projectId,
      dto.repositoryId,
      dto.type,
      dto.config,
      dto.requirementId,
      userId,
      "queued",
      dto.sourceBranch,
      dto.targetBranch,
    );

    await this.taskQueue.add("execute", { taskId: task.id });

    const reviewers = await this.prisma.user.findMany({
      where: { organizationId: orgId },
    });

    for (const reviewer of reviewers) {
      await this.notificationService.notify({
        orgId,
        userId: reviewer.id,
        type: "task.created",
        title: `Nueva tarea en ejecución`,
        body: `${currentUser["email"] as string} creó y ejecutó una tarea en ${dto.projectId}`,
        resourceType: "task",
        resourceId: task.id,
      });
    }

    return task;
  }

  @Post(":id/approve")
  @HttpCode(HttpStatus.OK)
  @Permissions("tasks:ver")
  @ApiOperation({ summary: "Approve a pending task for execution" })
  async approve(
    @Param("id") id: string,
    @CurrentUser() currentUser: Record<string, unknown>,
  ) {
    const orgId = currentUser["organizationId"] as string;
    const userId = currentUser["sub"] as string;

    const task = await this.prisma.task.findFirst({
      where: { id, organizationId: orgId },
    });
    if (!task) throw new ForbiddenException("Tarea no encontrada");
    if (task.status !== "pending_approval") {
      throw new ForbiddenException(`La tarea está en estado ${task.status}, no se puede aprobar`);
    }

    const budgetCheck = await this.budgetService.checkBudgetByUser(orgId, userId, DEFAULT_ESTIMATED_COST_CENTS);
    if (!budgetCheck.fits) {
      throw new ForbiddenException("Presupuesto insuficiente para ejecutar esta tarea");
    }

    await this.taskService.updateStatus(id, orgId, "queued");
    await this.taskQueue.add("execute", { taskId: task.id });

    await this.notificationService.notify({
      orgId,
      userId: task.createdBy ?? userId,
      type: "task.approved",
      title: "Tarea aprobada",
      body: `Tu tarea fue aprobada y está en ejecución`,
      resourceType: "task",
      resourceId: id,
    });

    return { message: "Tarea aprobada y encolada para ejecución" };
  }

  @Get()
  @ApiOperation({ summary: "List all tasks" })
  findAll(
    @CurrentUser("organizationId") orgId: string,
    @Query("status") status?: string,
  ) {
    return this.taskService.findAll(orgId, status);
  }

  @Get(":id")
  @ApiOperation({ summary: "Get a task by ID" })
  findOne(
    @Param("id") id: string,
    @CurrentUser("organizationId") orgId: string,
  ) {
    return this.taskService.findOne(id, orgId);
  }

  @Get(":id/runs")
  @ApiOperation({ summary: "Get agent runs for a task" })
  async getRuns(@Param("id") id: string) {
    const runs = await this.prisma.agentRun.findMany({
      where: { taskId: id },
      orderBy: { startedAt: "desc" },
    });
    return runs.map((r) => {
      const artifacts = (r.artifacts ?? {}) as Record<string, unknown>;
      return {
        ...r,
        report: typeof artifacts["report"] === "string" ? artifacts["report"] : undefined,
        summary: typeof artifacts["summary"] === "string" ? artifacts["summary"] : undefined,
      };
    });
  }

  @Post(":id/cancel")
  @ApiOperation({ summary: "Cancel a task" })
  @Permissions("tasks:ver")
  cancel(
    @Param("id") id: string,
    @CurrentUser("organizationId") orgId: string,
  ) {
    return this.taskService.cancel(id, orgId);
  }

  @Post(":id/retry")
  @HttpCode(HttpStatus.OK)
  @Permissions("tasks:ver")
  @ApiOperation({ summary: "Retry a failed task" })
  async retry(
    @Param("id") id: string,
    @CurrentUser() currentUser: Record<string, unknown>,
  ) {
    const orgId = currentUser["organizationId"] as string;
    const userId = currentUser["sub"] as string;

    const task = await this.prisma.task.findFirst({
      where: { id, organizationId: orgId },
    });
    if (!task) throw new ForbiddenException("Tarea no encontrada");
    if (task.status !== "failed" && task.status !== "cancelled") {
      throw new ForbiddenException(`La tarea está en estado ${task.status}, no se puede reintentar`);
    }

    const budgetCheck = await this.budgetService.checkBudgetByUser(orgId, userId, DEFAULT_ESTIMATED_COST_CENTS);
    if (!budgetCheck.fits) {
      throw new ForbiddenException("Presupuesto insuficiente para reintentar esta tarea");
    }

    await this.taskService.updateStatus(id, orgId, "queued");
    await this.taskQueue.add("execute", { taskId: task.id });

    await this.notificationService.notify({
      orgId,
      userId: task.createdBy ?? userId,
      type: "task.retried",
      title: "Tarea reintentada",
      body: `Tu tarea fue reintentada y está en ejecución`,
      resourceType: "task",
      resourceId: id,
    });

    return { message: "Tarea reintentada y encolada para ejecución" };
  }

  @Delete(":id")
  @HttpCode(HttpStatus.OK)
  @Permissions("tasks:eliminar")
  @ApiOperation({ summary: "Delete a task (only terminal statuses)" })
  async remove(
    @Param("id") id: string,
    @CurrentUser("organizationId") orgId: string,
  ) {
    return this.taskService.remove(id, orgId);
  }
}
