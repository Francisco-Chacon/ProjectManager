import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../common/database/prisma.service";

type ProviderRecord = Prisma.ProviderGetPayload<true>;

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async listUsers(orgId: string) {
    return this.prisma.user.findMany({ where: { organizationId: orgId }, orderBy: { createdAt: "asc" } });
  }

  async listProjects(orgId: string) {
    return this.prisma.project.findMany({ where: { organizationId: orgId } });
  }

  async listRepositories(orgId: string) {
    return this.prisma.repository.findMany({ where: { organizationId: orgId } });
  }

  async listSkills(orgId: string) {
    return this.prisma.skill.findMany({ where: { organizationId: orgId } });
  }

  async listProviders(orgId: string) {
    const providers = await this.prisma.provider.findMany({ where: { organizationId: orgId } });
    return providers.map((p: ProviderRecord) => ({
      id: p.id,
      name: p.name,
      baseUrl: p.baseUrl,
      apiKey: p.apiKeyEncrypted ? "****" : "",
      status: p.status,
      config: p.config,
    }));
  }

  async listBudgets(orgId: string) {
    return this.prisma.budget.findMany({ where: { organizationId: orgId } });
  }

  async listAudit(orgId: string, filters: { action?: string; limit?: number }) {
    const where: Record<string, unknown> = { organizationId: orgId };
    if (filters.action) where["action"] = filters.action;
    return this.prisma.auditEvent.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: filters.limit || 50,
    });
  }
}
