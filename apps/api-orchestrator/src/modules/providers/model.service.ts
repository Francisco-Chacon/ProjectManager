import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../common/database/prisma.service";

@Injectable()
export class ModelService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertProviderInOrg(providerId: string, orgId: string): Promise<void> {
    const provider = await this.prisma.provider.findFirst({
      where: { id: providerId, organizationId: orgId },
    });
    if (!provider) throw new NotFoundException("Provider not found in organization");
  }

  private async getOrgProviderIds(orgId: string): Promise<string[]> {
    const providers = await this.prisma.provider.findMany({
      where: { organizationId: orgId },
      select: { id: true },
    });
    return providers.map((p) => p.id);
  }

  async create(
    orgId: string,
    data: {
      providerId: string;
      name: string;
      variant?: string;
      type: string;
      config?: Record<string, unknown>;
      costPer1k?: number;
    },
  ) {
    await this.assertProviderInOrg(data.providerId, orgId);
    return this.prisma.aIModel.create({
      data: {
        providerId: data.providerId,
        name: data.name,
        variant: data.variant ?? "default",
        type: data.type,
        config: (data.config ?? {}) as Prisma.InputJsonValue,
        costPer1k: data.costPer1k ?? 0,
      },
    });
  }

  async findAll(orgId: string) {
    const providerIds = await this.getOrgProviderIds(orgId);
    if (providerIds.length === 0) return [];
    return this.prisma.aIModel.findMany({
      where: { providerId: { in: providerIds } },
      orderBy: { createdAt: "desc" },
    });
  }

  async findOne(id: string, orgId: string) {
    const providerIds = await this.getOrgProviderIds(orgId);
    const model = await this.prisma.aIModel.findFirst({
      where: { id, providerId: { in: providerIds } },
    });
    if (!model) throw new NotFoundException("Model not found");
    return model;
  }

  async update(id: string, orgId: string, data: Record<string, unknown>) {
    const providerIds = await this.getOrgProviderIds(orgId);
    const model = await this.prisma.aIModel.findFirst({
      where: { id, providerId: { in: providerIds } },
    });
    if (!model) throw new NotFoundException("Model not found");
    return this.prisma.aIModel.update({
      where: { id },
      data: data as Prisma.AIModelUpdateInput,
    });
  }

  async remove(id: string, orgId: string) {
    const providerIds = await this.getOrgProviderIds(orgId);
    const model = await this.prisma.aIModel.findFirst({
      where: { id, providerId: { in: providerIds } },
    });
    if (!model) throw new NotFoundException("Model not found");
    return this.prisma.aIModel.update({
      where: { id },
      data: { status: "disabled" },
    });
  }
}
