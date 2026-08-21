import { Injectable, ForbiddenException, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../common/database/prisma.service";

const DELETABLE_STATUSES = ["pending_approval", "success", "failed", "cancelled"];

@Injectable()
export class TaskService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    orgId: string,
    projectId: string,
    repositoryId: string,
    type: string,
    config?: Record<string, unknown>,
    requirementId?: string,
    createdBy?: string,
    initialStatus = "queued",
    sourceBranch?: string,
    targetBranch?: string,
  ) {
    return this.prisma.task.create({
      data: {
        organizationId: orgId,
        projectId,
        repositoryId,
        requirementId: requirementId ?? null,
        type,
        status: initialStatus,
        config: (config ?? {}) as Prisma.InputJsonValue,
        limits: {} as Prisma.InputJsonValue,
        correlationId: `task-${Date.now()}`,
        createdBy: createdBy ?? null,
        sourceBranch: sourceBranch ?? null,
        targetBranch: targetBranch ?? null,
      },
    });
  }

  async findAll(orgId: string, statusFilter?: string) {
    const where: Prisma.TaskWhereInput = { organizationId: orgId };
    if (statusFilter) where.status = statusFilter;

    const tasks = await this.prisma.task.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        requirement: { select: { title: true } },
        repository: { select: { fullName: true } },
      },
    });

    return tasks.map((t) => ({
      ...t,
      requirementTitle: t.requirement?.title ?? null,
      repositoryName: t.repository?.fullName ?? null,
    }));
  }

  async findOne(id: string, orgId: string) {
    const task = await this.prisma.task.findFirst({
      where: { id, organizationId: orgId },
      include: {
        requirement: { select: { title: true } },
        repository: { select: { fullName: true } },
      },
    });
    if (!task) return null;
    return {
      ...task,
      requirementTitle: task.requirement?.title ?? null,
      repositoryName: task.repository?.fullName ?? null,
    };
  }

  async updateStatus(id: string, orgId: string, status: string) {
    return this.prisma.task.updateMany({
      where: { id, organizationId: orgId },
      data: { status },
    });
  }

  async cancel(id: string, orgId: string) {
    return this.prisma.task.updateMany({
      where: { id, organizationId: orgId },
      data: { status: "cancelled" },
    });
  }

  async remove(id: string, orgId: string) {
    const task = await this.prisma.task.findFirst({ where: { id, organizationId: orgId } });
    if (!task) throw new NotFoundException("Tarea no encontrada");
    if (!DELETABLE_STATUSES.includes(task.status)) {
      throw new ForbiddenException(
        `Solo se pueden eliminar tareas sin ejecución activa (pendientes de aprobación o finalizadas). Estado actual: ${task.status}`,
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.pullRequest.deleteMany({ where: { taskId: id } });
      await tx.agentRun.deleteMany({ where: { taskId: id } });
      await tx.task.deleteMany({ where: { id, organizationId: orgId } });
    });

    return { deleted: true, id };
  }
}
