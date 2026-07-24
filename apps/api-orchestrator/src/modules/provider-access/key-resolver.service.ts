import { Injectable, ForbiddenException } from "@nestjs/common";
import { PrismaService } from "../../common/database/prisma.service";
import { UserProviderKeyService } from "../user-provider-keys/user-provider-key.service";
import { ProviderBlockService } from "../provider-blocks/provider-block.service";
import { CryptoService } from "../../common/crypto.service";

export type KeySource = "org" | "user" | "auto";

export interface ResolvedKey {
  source: "org" | "user";
  provider: string;
  apiKey: string;
  providerId?: string;
}

@Injectable()
export class KeyResolverService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly userKeyService: UserProviderKeyService,
    private readonly blockService: ProviderBlockService,
    private readonly crypto: CryptoService,
  ) {}

  async resolve(
    orgId: string,
    userId: string,
    providerName: string,
    source: KeySource = "auto",
  ): Promise<ResolvedKey> {
    const isBlocked = await this.blockService.isBlocked(orgId, userId, providerName);
    if (isBlocked) {
      throw new ForbiddenException(`No tenés acceso al proveedor "${providerName}"`);
    }

    const hasUserKey = await this.userKeyService.hasKey(orgId, userId, providerName);

    if (source === "user") {
      if (!hasUserKey) {
        throw new ForbiddenException(`No configuraste una API key para "${providerName}"`);
      }
      const apiKey = await this.userKeyService.getDecrypted(orgId, userId, providerName);
      return { source: "user", provider: providerName, apiKey };
    }

    if (source === "org") {
      const provider = await this.prisma.provider.findFirst({
        where: { organizationId: orgId, name: providerName, status: "active" },
      });
      if (!provider?.apiKeyEncrypted) {
        throw new ForbiddenException(`La organización no tiene API key para "${providerName}"`);
      }
      return {
        source: "org",
        provider: providerName,
        apiKey: this.crypto.decrypt(provider.apiKeyEncrypted),
        providerId: provider.id,
      };
    }

    if (hasUserKey) {
      const apiKey = await this.userKeyService.getDecrypted(orgId, userId, providerName);
      return { source: "user", provider: providerName, apiKey };
    }

    const provider = await this.prisma.provider.findFirst({
      where: { organizationId: orgId, name: providerName, status: "active" },
    });
    if (!provider?.apiKeyEncrypted) {
      throw new ForbiddenException(`No hay API key disponible para "${providerName}"`);
    }
    return {
      source: "org",
      provider: providerName,
      apiKey: this.crypto.decrypt(provider.apiKeyEncrypted),
      providerId: provider.id,
    };
  }
}
