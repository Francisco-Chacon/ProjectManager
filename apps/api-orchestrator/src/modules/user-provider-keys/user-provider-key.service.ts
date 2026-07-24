import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../common/database/prisma.service";
import { CryptoService } from "../../common/crypto.service";

@Injectable()
export class UserProviderKeyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
  ) {}

  async create(orgId: string, userId: string, provider: string, apiKey: string, label = "") {
    const existing = await this.prisma.userProviderKey.findUnique({
      where: { organizationId_userId_provider: { organizationId: orgId, userId, provider } },
    });
    if (existing) {
      return this.prisma.userProviderKey.update({
        where: { id: existing.id },
        data: { apiKeyEncrypted: this.crypto.encrypt(apiKey), label, updatedAt: new Date() },
      });
    }
    return this.prisma.userProviderKey.create({
      data: {
        organizationId: orgId,
        userId,
        provider,
        label,
        apiKeyEncrypted: this.crypto.encrypt(apiKey),
      },
    });
  }

  async findByUser(orgId: string, userId: string) {
    const keys = await this.prisma.userProviderKey.findMany({
      where: { organizationId: orgId, userId },
      orderBy: { createdAt: "desc" },
    });
    return keys.map((k) => ({
      id: k.id,
      organizationId: k.organizationId,
      userId: k.userId,
      provider: k.provider,
      label: k.label,
      createdAt: k.createdAt,
      updatedAt: k.updatedAt,
      hasKey: true,
    }));
  }

  async getDecrypted(orgId: string, userId: string, provider: string): Promise<string> {
    const key = await this.prisma.userProviderKey.findUnique({
      where: { organizationId_userId_provider: { organizationId: orgId, userId, provider } },
    });
    if (!key) throw new NotFoundException("No tienes una API key configurada para este proveedor");
    return this.crypto.decrypt(key.apiKeyEncrypted);
  }

  async remove(orgId: string, userId: string, provider: string) {
    const key = await this.prisma.userProviderKey.findUnique({
      where: { organizationId_userId_provider: { organizationId: orgId, userId, provider } },
    });
    if (!key) throw new NotFoundException("API key no encontrada");
    await this.prisma.userProviderKey.delete({ where: { id: key.id } });
    return { ok: true };
  }

  async hasKey(orgId: string, userId: string, provider: string): Promise<boolean> {
    const key = await this.prisma.userProviderKey.findUnique({
      where: { organizationId_userId_provider: { organizationId: orgId, userId, provider } },
      select: { id: true },
    });
    return !!key;
  }
}
