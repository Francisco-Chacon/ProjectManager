import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../common/database/prisma.service";

@Injectable()
export class RequirementService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    orgId: string,
    projectId: string | undefined,
    conversationId: string,
    userId: string,
    data: {
      title: string;
      description: string;
      scope?: string;
      priority?: string;
      impact?: string;
      acceptanceCriteria?: string[];
    },
  ) {
    return this.prisma.requirement.create({
      data: {
        organizationId: orgId,
        projectId: projectId ?? null,
        conversationId,
        title: data.title,
        description: data.description,
        scope: data.scope ?? null,
        priority: data.priority ?? "medium",
        impact: data.impact ?? null,
        acceptanceCriteria: (data.acceptanceCriteria ?? []) as Prisma.InputJsonValue,
        status: "draft",
        version: 1,
        createdBy: userId,
      },
    });
  }

  async findAll(
    orgId: string,
    filters?: {
      status?: string;
      projectId?: string;
      priority?: string;
      page?: number;
      limit?: number;
    },
  ) {
    const page = filters?.page ?? 1;
    const limit = filters?.limit ?? 20;
    const where: Prisma.RequirementWhereInput = { organizationId: orgId };

    if (filters?.status) where.status = filters.status;
    if (filters?.projectId) where.projectId = filters.projectId;
    if (filters?.priority) where.priority = filters.priority;

    const [data, total] = await Promise.all([
      this.prisma.requirement.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.requirement.count({ where }),
    ]);

    return { data, total, page, limit };
  }

  async findOne(id: string, orgId: string) {
    const req = await this.prisma.requirement.findFirst({
      where: { id, organizationId: orgId },
    });
    if (!req) throw new NotFoundException("Requirement not found");
    return req;
  }

  async update(
    id: string,
    orgId: string,
    userId: string,
    data: {
      title?: string;
      description?: string;
      scope?: string;
      priority?: string;
      status?: string;
      acceptanceCriteria?: string[];
    },
  ) {
    const result = await this.prisma.requirement.updateMany({
      where: { id, organizationId: orgId },
      data: {
        ...data,
        acceptanceCriteria: data.acceptanceCriteria as Prisma.InputJsonValue | undefined,
        version: { increment: 1 },
        createdBy: userId,
      },
    });
    if (result.count === 0) throw new NotFoundException("Requirement not found");
    return this.findOne(id, orgId);
  }

  async approve(id: string, orgId: string, approverId: string) {
    const result = await this.prisma.requirement.updateMany({
      where: { id, organizationId: orgId },
      data: {
        status: "approved",
        approvedBy: approverId,
        approvedAt: new Date(),
      },
    });
    if (result.count === 0) throw new NotFoundException("Requirement not found");
    return this.findOne(id, orgId);
  }

  async reject(id: string, orgId: string, rejecterId: string, reason?: string) {
    const result = await this.prisma.requirement.updateMany({
      where: { id, organizationId: orgId },
      data: {
        status: "rejected",
        approvedBy: rejecterId,
        scope: reason ?? null,
      },
    });
    if (result.count === 0) throw new NotFoundException("Requirement not found");
    return this.findOne(id, orgId);
  }
}
