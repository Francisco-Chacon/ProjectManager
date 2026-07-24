import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../common/database/prisma.service";

@Injectable()
export class ConversationService {
  constructor(private readonly prisma: PrismaService) {}

  async create(orgId: string, userId: string, projectId?: string, title?: string) {
    return this.prisma.conversation.create({
      data: { organizationId: orgId, userId, projectId: projectId ?? null, title: title ?? null },
    });
  }

  async findAll(orgId: string) {
    return this.prisma.conversation.findMany({
      where: { organizationId: orgId, status: "active" },
      orderBy: { updatedAt: "desc" },
    });
  }

  async findOne(id: string, orgId: string) {
    return this.prisma.conversation.findFirst({ where: { id, organizationId: orgId } });
  }

  async update(id: string, orgId: string, data: { title?: string; status?: string }) {
    return this.prisma.conversation.update({ where: { id }, data });
  }

  async delete(id: string, _orgId: string) {
    await this.prisma.conversation.update({ where: { id }, data: { status: "archived" } });
    return { deleted: true, id };
  }
}
