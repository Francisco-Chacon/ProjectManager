import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../common/database/prisma.service";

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

  async findAll(orgId: string) {
    return this.prisma.task.findMany({
      where: { organizationId: orgId },
      orderBy: { createdAt: "desc" },
    });
  }

  async findOne(id: string, orgId: string) {
    return this.prisma.task.findFirst({
      where: { id, organizationId: orgId },
    });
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
}
