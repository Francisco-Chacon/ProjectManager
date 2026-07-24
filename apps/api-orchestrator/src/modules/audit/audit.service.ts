import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../common/database/prisma.service";

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async log(data: {
    orgId: string;
    action: string;
    resourceType: string;
    resourceId?: string;
    userId?: string;
    projectId?: string;
    taskId?: string;
    runId?: string;
    oldValue?: Record<string, unknown>;
    newValue?: Record<string, unknown>;
    metadata?: Record<string, unknown>;
    correlationId?: string;
    ipAddress?: string;
  }) {
    return this.prisma.auditEvent.create({
      data: {
        organizationId: data.orgId,
        action: data.action,
        resourceType: data.resourceType,
        resourceId: data.resourceId ?? null,
        userId: data.userId ?? null,
        projectId: data.projectId ?? null,
        taskId: data.taskId ?? null,
        runId: data.runId ?? null,
        oldValue: (data.oldValue as Prisma.InputJsonValue) ?? undefined,
        newValue: (data.newValue as Prisma.InputJsonValue) ?? undefined,
        metadata: (data.metadata ?? {}) as Prisma.InputJsonValue,
        correlationId: data.correlationId ?? null,
        ipAddress: data.ipAddress ?? null,
      },
    });
  }

  async findAll(orgId: string, filters?: {
    action?: string;
    resourceType?: string;
    taskId?: string;
    page?: number;
    limit?: number;
  }) {
    const page = filters?.page ?? 1;
    const limit = filters?.limit ?? 50;
    const where: Record<string, unknown> = { organizationId: orgId };

    if (filters?.action) where.action = filters.action;
    if (filters?.resourceType) where.resourceType = filters.resourceType;
    if (filters?.taskId) where.taskId = filters.taskId;

    const [data, total] = await Promise.all([
      this.prisma.auditEvent.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.auditEvent.count({ where }),
    ]);

    return { data, total, page, limit };
  }
}
