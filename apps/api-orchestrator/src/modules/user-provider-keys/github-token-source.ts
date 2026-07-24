import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../common/database/prisma.service";
import { CryptoService } from "../../common/crypto.service";
import type { UserTokenSource } from "@inverai/github-adapter";

@Injectable()
export class GitHubUserTokenSource implements UserTokenSource {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
  ) {}

  async resolve(userId: string): Promise<string | null> {
    const key = await this.prisma.userProviderKey.findFirst({
      where: { userId, provider: "github" },
      select: { apiKeyEncrypted: true },
    });
    if (!key?.apiKeyEncrypted) return null;
    try {
      return this.crypto.decrypt(key.apiKeyEncrypted);
    } catch {
      return null;
    }
  }

  async store(userId: string, token: string): Promise<void> {
    const encrypted = this.crypto.encrypt(token);
    // Buscar key existente para obtener organizationId
    const existing = await this.prisma.userProviderKey.findFirst({
      where: { userId, provider: "github" },
      select: { id: true, organizationId: true },
    });

    if (existing) {
      await this.prisma.userProviderKey.update({
        where: { id: existing.id },
        data: { apiKeyEncrypted: encrypted },
      });
    } else {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { organizationId: true },
      });
      if (!user) throw new Error("Usuario no encontrado");
      await this.prisma.userProviderKey.create({
        data: {
          userId,
          provider: "github",
          organizationId: user.organizationId,
          apiKeyEncrypted: encrypted,
        },
      });
    }
  }

  async revoke(userId: string): Promise<void> {
    await this.prisma.userProviderKey.deleteMany({
      where: { userId, provider: "github" },
    });
  }
}
