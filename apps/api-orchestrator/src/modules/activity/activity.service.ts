import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../common/database/prisma.service";

@Injectable()
export class ActivityService {
  constructor(private readonly prisma: PrismaService) {}

  async getOrgActivity(orgId: string, limit = 50) {
    const [recentTasks, recentAudit, lockedWorktrees] = await Promise.all([
      this.prisma.task.findMany({
        where: { organizationId: orgId },
        orderBy: { createdAt: "desc" },
        take: limit,
        select: {
          id: true,
          type: true,
          status: true,
          createdAt: true,
          createdBy: true,
        },
      }),
      this.prisma.auditEvent.findMany({
        where: { organizationId: orgId },
        orderBy: { createdAt: "desc" },
        take: limit,
        select: {
          id: true,
          action: true,
          userId: true,
          metadata: true,
          createdAt: true,
        },
      }),
      this.prisma.task.findMany({
        where: { organizationId: orgId, status: { in: ["preparing", "running", "validating", "delivering"] } },
        select: { id: true, repositoryId: true, status: true, createdBy: true, updatedAt: true },
      }),
    ]);

    const merged = [
      ...recentTasks.map((t) => ({
        type: "task" as const,
        id: t.id,
        action: `task.${t.status}`,
        description: `Tarea ${t.type} en estado ${t.status}`,
        userId: t.createdBy,
        createdAt: t.createdAt,
      })),
      ...recentAudit.map((a) => ({
        type: "audit" as const,
        id: a.id,
        action: a.action,
        description: a.metadata as unknown as string ?? a.action,
        userId: a.userId,
        createdAt: a.createdAt,
      })),
    ];

    merged.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    return {
      events: merged.slice(0, limit),
      activeTasks: lockedWorktrees,
      activeCount: lockedWorktrees.length,
    };
  }
}
