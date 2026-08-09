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
    const messages = await this.prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: "asc" },
      include: { attachments: true },
    });
    return messages.map((msg) => ({
      id: msg.id,
      conversationId: msg.conversationId,
      role: msg.role,
      content: msg.content,
      type: msg.attachments.length > 0 ? (msg.attachments[0]!.mimeType.startsWith("image/") ? "image" : msg.attachments[0]!.mimeType.startsWith("audio/") ? "audio" : "document") : "text",
      attachments: msg.attachments.map((att) => ({
        id: att.id,
        filename: att.fileName,
        mimeType: att.mimeType,
        size: att.size,
        url: `/api/v1/conversations/${conversationId}/files/${att.storageKey}`,
        status: att.status as "uploading" | "ready" | "error",
      })),
      metadata: msg.metadata,
      createdAt: msg.createdAt.toISOString(),
    }));
  }
}
