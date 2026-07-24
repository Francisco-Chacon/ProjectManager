import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../common/database/prisma.service";

@Injectable()
export class MessageService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertConversationInOrg(conversationId: string, orgId: string): Promise<void> {
    const conversation = await this.prisma.conversation.findFirst({
      where: { id: conversationId, organizationId: orgId },
    });
    if (!conversation) throw new NotFoundException("Conversation not found");
  }

  async create(
    orgId: string,
    conversationId: string,
    role: string,
    content: string,
    metadata?: Record<string, unknown>,
  ) {
    await this.assertConversationInOrg(conversationId, orgId);
    return this.prisma.message.create({
      data: {
        conversationId,
        role,
        content,
        metadata: (metadata ?? {}) as Prisma.InputJsonValue,
      },
    });
  }

  async findByConversation(orgId: string, conversationId: string) {
    await this.assertConversationInOrg(conversationId, orgId);
    return this.prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: "asc" },
    });
  }
}
