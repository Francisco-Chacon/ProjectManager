import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../common/database/prisma.service";

@Injectable()
export class ProviderBlockService {
  constructor(private readonly prisma: PrismaService) {}

  async block(orgId: string, userId: string, provider: string, blockedBy: string, reason?: string) {
    const existing = await this.prisma.providerBlock.findUnique({
      where: { organizationId_userId_provider: { organizationId: orgId, userId, provider } },
    });
    if (existing) return existing;

    return this.prisma.providerBlock.create({
      data: { organizationId: orgId, userId, provider, blockedBy, reason },
    });
  }

  async unblock(orgId: string, userId: string, provider: string) {
    const block = await this.prisma.providerBlock.findUnique({
      where: { organizationId_userId_provider: { organizationId: orgId, userId, provider } },
    });
    if (!block) throw new NotFoundException("Bloqueo no encontrado");
    await this.prisma.providerBlock.delete({ where: { id: block.id } });
    return { ok: true };
  }

  async isBlocked(orgId: string, userId: string, provider: string): Promise<boolean> {
    const block = await this.prisma.providerBlock.findUnique({
      where: { organizationId_userId_provider: { organizationId: orgId, userId, provider } },
      select: { id: true },
    });
    return !!block;
  }

  async listBlocks(orgId: string) {
    return this.prisma.providerBlock.findMany({
      where: { organizationId: orgId },
      orderBy: { createdAt: "desc" },
    });
  }

  async listUserBlocks(orgId: string, userId: string) {
    return this.prisma.providerBlock.findMany({
      where: { organizationId: orgId, userId },
    });
  }
}
