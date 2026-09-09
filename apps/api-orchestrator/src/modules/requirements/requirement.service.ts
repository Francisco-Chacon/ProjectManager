import { Injectable, NotFoundException, Logger } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../common/database/prisma.service";
import { normalizeToMarkdown } from "../../common/html-to-markdown";
import type { GitHostingPort, CorrelationId } from "@inverai/contracts";
import { GitProviderRegistry } from "../task-orchestrator/git-provider.registry";

@Injectable()
export class RequirementService {
  private readonly logger = new Logger(RequirementService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly gitProviderRegistry: GitProviderRegistry,
  ) {}

  private async resolveGitHosting(
    orgId: string,
    repositoryFullName: string,
  ): Promise<GitHostingPort | null> {
    const repo = await this.prisma.repository.findFirst({
      where: { organizationId: orgId, fullName: repositoryFullName },
      select: { platform: true },
    });
    return this.gitProviderRegistry.resolve(repo?.platform ?? "github", orgId);
  }

  async create(
    orgId: string,
    projectId: string | undefined,
    conversationId: string,
    userId: string,
    data: {
      title: string;
      description: string;
      scope?: string;
      priority?: string;
      impact?: string;
      acceptanceCriteria?: string[];
      repositoryId?: string;
    },
  ) {
    return this.prisma.requirement.create({
      data: {
        organizationId: orgId,
        projectId: projectId ?? null,
        repositoryId: data.repositoryId ?? null,
        conversationId,
        title: data.title,
        description: normalizeToMarkdown(data.description) ?? "",
        scope: normalizeToMarkdown(data.scope ?? null),
        priority: data.priority ?? "medium",
        impact: data.impact ?? null,
        acceptanceCriteria: (data.acceptanceCriteria ?? []) as Prisma.InputJsonValue,
        status: "draft",
        version: 1,
        createdBy: userId,
      },
    });
  }

  async findAll(
    orgId: string,
    filters?: {
      status?: string;
      projectId?: string;
      priority?: string;
      page?: number;
      limit?: number;
    },
  ) {
    const page = filters?.page ?? 1;
    const limit = filters?.limit ?? 20;
    const where: Prisma.RequirementWhereInput = { organizationId: orgId };

    if (filters?.status) where.status = filters.status;
    if (filters?.projectId) where.projectId = filters.projectId;
    if (filters?.priority) where.priority = filters.priority;

    const [data, total] = await Promise.all([
      this.prisma.requirement.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.requirement.count({ where }),
    ]);

    return { data, total, page, limit };
  }

  async findOne(id: string, orgId: string) {
    const req = await this.prisma.requirement.findFirst({
      where: { id, organizationId: orgId },
    });
    if (!req) throw new NotFoundException("Requirement not found");
    return req;
  }

  async update(
    id: string,
    orgId: string,
    userId: string,
    data: {
      title?: string;
      description?: string;
      scope?: string;
      priority?: string;
      status?: string;
      acceptanceCriteria?: string[];
      repositoryId?: string;
    },
  ) {
    const result = await this.prisma.requirement.updateMany({
      where: { id, organizationId: orgId },
      data: {
        ...data,
        description:
          data.description !== undefined
            ? normalizeToMarkdown(data.description) ?? ""
            : undefined,
        scope: data.scope !== undefined ? normalizeToMarkdown(data.scope) : undefined,
        acceptanceCriteria: data.acceptanceCriteria as Prisma.InputJsonValue | undefined,
        version: { increment: 1 },
        createdBy: userId,
      },
    });
    if (result.count === 0) throw new NotFoundException("Requirement not found");
    return this.findOne(id, orgId);
  }

  async approve(
    id: string,
    orgId: string,
    approverId: string,
    options?: { repositoryId?: string; repositoryFullName?: string },
  ) {
    const requirement = await this.findOne(id, orgId);
    if (requirement.status === "approved") {
      return requirement;
    }

    const repositoryId = options?.repositoryId ?? requirement.repositoryId;

    const result = await this.prisma.requirement.updateMany({
      where: { id, organizationId: orgId },
      data: {
        status: "approved",
        approvedBy: approverId,
        approvedAt: new Date(),
        repositoryId: repositoryId ?? null,
      },
    });
    if (result.count === 0) throw new NotFoundException("Requirement not found");

    const updated = await this.findOne(id, orgId);

    let effectiveRepo = options?.repositoryFullName;
    if (!effectiveRepo && repositoryId) {
      effectiveRepo = await this.getRepositoryFullName(repositoryId);
    }

    if (effectiveRepo) {
      await this.linkToGitHubIssue(updated, effectiveRepo, orgId);
    }

    return updated;
  }

  private async getRepositoryFullName(repositoryId: string | null | undefined) {
    if (!repositoryId) return undefined;
    const repo = await this.prisma.repository.findFirst({ where: { id: repositoryId } });
    return repo?.fullName ?? undefined;
  }

  async reject(id: string, orgId: string, rejecterId: string, reason?: string) {
    const result = await this.prisma.requirement.updateMany({
      where: { id, organizationId: orgId },
      data: {
        status: "rejected",
        approvedBy: rejecterId,
        scope: reason ?? null,
      },
    });
    if (result.count === 0) throw new NotFoundException("Requirement not found");
    return this.findOne(id, orgId);
  }

  async remove(id: string, orgId: string) {
    const requirement = await this.findOne(id, orgId);
    await this.prisma.$transaction(async (tx) => {
      await tx.task.updateMany({
        where: { requirementId: id, organizationId: orgId },
        data: { requirementId: null },
      });
      await tx.requirement.deleteMany({
        where: { id, organizationId: orgId },
      });
    });
    return { deleted: true, id };
  }

  private async linkToGitHubIssue(
    requirement: Awaited<ReturnType<RequirementService["findOne"]>>,
    repositoryFullName: string,
    orgId: string,
  ) {
    const gitHosting = await this.resolveGitHosting(orgId, repositoryFullName);
    if (!gitHosting) return;

    const [owner, repo] = repositoryFullName.split("/");
    if (!owner || !repo) {
      this.logger.warn(`Invalid repository name: ${repositoryFullName}`);
      return;
    }

    const acceptanceCriteria = (
      Array.isArray(requirement.acceptanceCriteria)
        ? (requirement.acceptanceCriteria as unknown[])
        : []
    )
      .map((ac, i: number) => {
        if (typeof ac === "string") return `${i + 1}. ${ac}`;
        if (ac && typeof ac === "object") {
          const obj = ac as Record<string, unknown>;
          return `${i + 1}. ${String(obj.criterion ?? obj.description ?? obj)}`;
        }
        return "";
      })
      .filter(Boolean)
      .join("\n");

    const body = [
      "## Descripción",
      requirement.description,
      "",
      "## Criterios de aceptación",
      acceptanceCriteria || "_No definidos_",
      "",
      "## Metadata",
      `- **Prioridad**: ${requirement.priority}`,
      `- **Impacto**: ${requirement.impact ?? "No especificado"}`,
      `- **Requerimiento ID**: ${requirement.id}`,
    ].join("\n");

    try {
      const result = await gitHosting.createIssue(
        owner,
        repo,
        {
          title: `[Req] ${requirement.title}`,
          body,
          labels: ["requirement", requirement.priority],
        },
        `req-${requirement.id}` as unknown as CorrelationId,
      );

      if (result.ok) {
        await this.prisma.requirement.update({
          where: { id: requirement.id, organizationId: orgId },
          data: {
            linkedIssue: result.value.number,
            linkedIssueUrl: result.value.htmlUrl,
          },
        });
        this.logger.log(
          `Requirement ${requirement.id} linked to issue #${result.value.number} in ${repositoryFullName}`,
        );
      } else {
        this.logger.error(
          `Failed to create issue for requirement ${requirement.id}: ${result.error}`,
        );
      }
    } catch (error) {
      this.logger.error(
        `Error linking requirement ${requirement.id} to GitHub issue`,
        error,
      );
    }
  }

  async linkExistingIssue(
    id: string,
    orgId: string,
    repositoryFullName: string,
    issueNumber: number,
  ) {
    const requirement = await this.findOne(id, orgId);

    const gitHosting = await this.resolveGitHosting(orgId, repositoryFullName);
    if (!gitHosting) {
      throw new Error("Git hosting no configurado");
    }

    const [owner, repo] = repositoryFullName.split("/");
    if (!owner || !repo) {
      throw new Error(`Repositorio inválido: ${repositoryFullName}`);
    }

    const issueResult = await gitHosting.getIssue(
      owner,
      repo,
      issueNumber,
      `req-${id}` as unknown as CorrelationId,
    );
    if (!issueResult.ok) {
      throw new Error(`No se pudo obtener el issue #${issueNumber}: ${issueResult.error.message}`);
    }

    await this.prisma.requirement.update({
      where: { id, organizationId: orgId },
      data: {
        linkedIssue: issueResult.value.number,
        linkedIssueUrl: issueResult.value.htmlUrl,
      },
    });

    return {
      ...requirement,
      linkedIssue: issueResult.value.number,
      linkedIssueUrl: issueResult.value.htmlUrl,
    };
  }

  async searchIssues(
    orgId: string,
    repositoryFullName: string,
    query?: string,
  ) {
    const gitHosting = await this.resolveGitHosting(orgId, repositoryFullName);
    if (!gitHosting) {
      throw new Error("Git hosting no configurado");
    }

    const [owner, repo] = repositoryFullName.split("/");
    if (!owner || !repo) {
      throw new Error(`Repositorio inválido: ${repositoryFullName}`);
    }

    const repoExists = await this.prisma.repository.findFirst({
      where: { organizationId: orgId, fullName: repositoryFullName },
    });
    if (!repoExists) {
      throw new Error(`Repositorio no autorizado: ${repositoryFullName}`);
    }

    const result = await gitHosting.searchIssues(
      owner,
      repo,
      query,
      `req-issues` as unknown as CorrelationId,
    );
    if (!result.ok) {
      throw new Error(`No se pudieron listar issues: ${result.error.message}`);
    }

    return result.value;
  }
}
