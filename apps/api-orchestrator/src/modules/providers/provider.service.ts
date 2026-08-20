import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../common/database/prisma.service";
import { CryptoService } from "../../common/crypto.service";

@Injectable()
export class ProviderService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
  ) {}

  async create(
    orgId: string,
    name: string,
    baseUrl: string,
    apiKey: string,
    config?: Record<string, unknown>,
  ) {
    const encrypted = this.crypto.encrypt(apiKey);
    return this.prisma.provider.create({
      data: {
        organizationId: orgId,
        name,
        baseUrl,
        apiKeyEncrypted: encrypted,
        config: (config ?? {}) as Prisma.InputJsonValue,
      },
    });
  }

  async findAll(orgId: string) {
    const providers = await this.prisma.provider.findMany({
      where: { organizationId: orgId },
      orderBy: { createdAt: "desc" },
    });
    return providers.map((p) => ({
      ...p,
      apiKeyEncrypted: undefined,
      apiKey: this.crypto.mask(p.apiKeyEncrypted ? "encrypted" : ""),
    }));
  }

  async findOne(id: string, orgId: string) {
    const provider = await this.prisma.provider.findFirst({
      where: { id, organizationId: orgId },
    });
    if (!provider) throw new NotFoundException("Provider not found");
    return {
      ...provider,
      apiKeyEncrypted: undefined,
      apiKey: provider.apiKeyEncrypted ? this.crypto.mask("key") : "",
    };
  }

  async findByName(orgId: string, name: string) {
    const providers = await this.prisma.provider.findMany({
      where: { organizationId: orgId },
    });
    const normalized = name.trim().toLowerCase();
    return providers.find((p) => p.name.trim().toLowerCase() === normalized) ?? null;
  }

  async findOneWithKey(id: string, orgId: string) {
    const provider = await this.prisma.provider.findFirst({
      where: { id, organizationId: orgId },
    });
    if (!provider) throw new NotFoundException("Provider not found");
    if (!provider.apiKeyEncrypted) return { ...provider, apiKey: null };
    return {
      ...provider,
      apiKey: this.crypto.decrypt(provider.apiKeyEncrypted),
      apiKeyEncrypted: undefined,
    };
  }

  async update(id: string, orgId: string, data: Record<string, unknown>) {
    const updateData: Record<string, unknown> = { ...data };
    if (typeof updateData.apiKey === "string" && (updateData.apiKey as string).length > 0) {
      updateData.apiKeyEncrypted = this.crypto.encrypt(updateData.apiKey as string);
    }
    delete updateData.apiKey;
    delete updateData.config;
    delete updateData.status;
    delete updateData.locked;
    const result = await this.prisma.provider.updateMany({
      where: { id, organizationId: orgId },
      data: updateData as Prisma.ProviderUpdateInput,
    });
    if (result.count === 0) throw new NotFoundException("Provider not found");
    return this.findOne(id, orgId);
  }

  async remove(id: string, orgId: string) {
    // Delete associated models first
    await this.prisma.aIModel.deleteMany({ where: { providerId: id } });
    const result = await this.prisma.provider.deleteMany({
      where: { id, organizationId: orgId },
    });
    if (result.count === 0) throw new NotFoundException("Provider not found");
    return { id, deleted: true };
  }
}
