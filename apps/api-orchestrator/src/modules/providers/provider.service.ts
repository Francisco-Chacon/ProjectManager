import { Injectable, NotFoundException, OnModuleInit, Logger } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../common/database/prisma.service";
import { CryptoService } from "../../common/crypto.service";
import { getProviderPreset } from "./provider-presets";

@Injectable()
export class ProviderService implements OnModuleInit {
  private readonly logger = new Logger(ProviderService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.migrateLegacyApiKeys();
  }

  private async migrateLegacyApiKeys(): Promise<void> {
    try {
      const settings = await this.prisma.systemSetting.findMany({
        where: { group: "api_keys" },
      });
      for (const setting of settings) {
        const providerName = setting.key.replace(/_key$/, "").trim();
        if (!providerName || !setting.value) continue;

        const existing = await this.findByName(setting.organizationId, providerName);
        if (existing) continue;

        const preset = getProviderPreset(providerName);
        const baseUrl = preset?.baseUrl ?? "";
        await this.prisma.provider.create({
          data: {
            organizationId: setting.organizationId,
            name: providerName,
            baseUrl,
            apiKeyEncrypted: this.crypto.encrypt(setting.value),
          },
        });
        this.logger.log(`Migrada API key legacy de "${providerName}" a la tabla providers`);
      }
    } catch (error) {
      this.logger.warn(`No se pudieron migrar API keys legacy: ${(error as Error).message}`);
    }
  }

  private resolveBaseUrl(name: string, baseUrl?: string): string {
    const trimmed = baseUrl?.trim();
    if (trimmed) return trimmed;
    const preset = getProviderPreset(name);
    return preset?.baseUrl ?? "";
  }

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
        baseUrl: this.resolveBaseUrl(name, baseUrl),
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

  async getApiKey(orgId: string, name: string): Promise<string | null> {
    const provider = await this.findByName(orgId, name);
    if (!provider?.apiKeyEncrypted) return null;
    return this.crypto.decrypt(provider.apiKeyEncrypted);
  }

  async getBaseUrl(orgId: string, name: string): Promise<string> {
    const provider = await this.findByName(orgId, name);
    if (provider?.baseUrl?.trim()) return provider.baseUrl;
    return getProviderPreset(name)?.baseUrl ?? "";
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

    const current = await this.prisma.provider.findFirst({ where: { id, organizationId: orgId } });
    const name = (updateData.name as string | undefined) ?? current?.name ?? "";
    const nextBaseUrl = updateData.baseUrl === undefined
      ? current?.baseUrl
      : this.resolveBaseUrl(name, updateData.baseUrl as string);
    if (nextBaseUrl !== undefined && nextBaseUrl !== null) {
      updateData.baseUrl = nextBaseUrl;
    }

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
