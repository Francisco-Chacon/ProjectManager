import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../common/database/prisma.service";

@Injectable()
export class NotificationService {
  constructor(private readonly prisma: PrismaService) {}

  async notify(data: {
    orgId: string;
    userId: string;
    type: string;
    title: string;
    body: string;
    resourceType?: string;
    resourceId?: string;
  }) {
    const { orgId, ...rest } = data;
    return this.prisma.notification.create({
      data: { ...rest, organizationId: orgId, read: false },
    });
  }

  async notifyOrg(orgId: string, type: string, title: string, body: string) {
    const users = await this.prisma.user.findMany({
      where: { organizationId: orgId },
      select: { id: true },
    });
    if (users.length === 0) return;
    await this.prisma.notification.createMany({
      data: users.map((u) => ({ organizationId: orgId, userId: u.id, type, title, body })),
    });
  }

  async findByUser(orgId: string, userId: string, onlyUnread?: boolean, page = 1, limit = 50) {
    const where: Record<string, unknown> = { organizationId: orgId, userId };
    if (onlyUnread) where["read"] = false;

    const [data, total] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.notification.count({ where }),
    ]);
    return { data, total, unread: await this.prisma.notification.count({ where: { ...where, read: false } }) };
  }

  async markRead(orgId: string, userId: string, id: string) {
    return this.prisma.notification.updateMany({
      where: { id, organizationId: orgId, userId },
      data: { read: true },
    });
  }

  async markAllRead(orgId: string, userId: string) {
    return this.prisma.notification.updateMany({
      where: { organizationId: orgId, userId, read: false },
      data: { read: true },
    });
  }
}
