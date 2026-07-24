import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../common/database/prisma.service";
import * as crypto from "crypto";

const MEMORY_STATUS_TRANSITIONS: Record<string, string[]> = {
  captured: ["classified", "conflicting", "archived", "expired"],
  classified: ["consolidated", "conflicting", "archived", "expired"],
  consolidated: ["approved", "conflicting", "archived", "expired"],
  approved: ["archived", "expired"],
  conflicting: ["classified", "consolidated", "archived", "expired"],
  archived: ["expired"],
  expired: [],
};

function isValidTransition(from: string, to: string): boolean {
  return MEMORY_STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}

function computeSearchText(
  title: string,
  content: string,
): string {
  return `${title} ${content}`.substring(0, 2000);
}

function normalizeConfidence(c?: string): string {
  const valid = ["low", "medium", "high", "verified"];
  return valid.includes(c ?? "") ? c! : "medium";
}

function normalizeClassification(c?: string): string {
  const valid = ["public", "internal", "confidential", "restricted"];
  return valid.includes(c ?? "") ? c! : "internal";
}

@Injectable()
export class MemoryService {
  constructor(private readonly prisma: PrismaService) {}

  async capture(orgId: string, data: {
    type: string;
    title: string;
    content: string;
    projectId: string;
    repositoryId?: string;
    source?: string;
    sourceVersion?: string;
    author?: string;
    classification?: string;
    confidence?: string;
    expiresAt?: Date;
  }) {
    return this.prisma.memory.create({
      data: {
        organizationId: orgId,
        projectId: data.projectId,
        repositoryId: data.repositoryId ?? null,
        type: data.type,
        title: data.title,
        content: data.content,
        source: data.source ?? null,
        sourceVersion: data.sourceVersion ?? null,
        author: data.author ?? null,
        classification: normalizeClassification(data.classification),
        confidence: normalizeConfidence(data.confidence),
        status: "captured",
        version: 1,
        searchText: computeSearchText(data.title, data.content),
        expiresAt: data.expiresAt ?? null,
      },
    });
  }

  async classify(id: string, orgId: string, type?: string) {
    const memory = await this.prisma.memory.findFirst({
      where: { id, organizationId: orgId },
    });
    if (!memory) return null;
    if (!isValidTransition(memory.status, "classified")) return null;

    return this.prisma.memory.update({
      where: { id },
      data: {
        status: "classified",
        ...(type ? { type } : {}),
        searchText: computeSearchText(memory.title, memory.content),
      },
    });
  }

  async normalize(id: string, orgId: string) {
    const memory = await this.prisma.memory.findFirst({
      where: { id, organizationId: orgId },
    });
    if (!memory) return null;

    const normalizedContent = memory.content
      .replace(/\r\n/g, "\n")
      .replace(/\n{4,}/g, "\n\n")
      .replace(/[ \t]+$/gm, "")
      .trim();

    return this.prisma.memory.update({
      where: { id },
      data: {
        content: normalizedContent,
        searchText: computeSearchText(memory.title, normalizedContent),
      },
    });
  }

  async consolidate(ids: string[], orgId: string) {
    if (ids.length < 2) return null;

    const memories = await this.prisma.memory.findMany({
      where: { id: { in: ids }, organizationId: orgId },
      orderBy: { version: "desc" },
    });

    if (memories.length < 2) return null;

    const primary = memories[0]!;
    const secondary = memories.slice(1);
    const mergedContent = [
      primary.content,
      ...secondary.map((m) => `---\n${m.content}`),
    ].join("\n\n");

    return this.prisma.memory.update({
      where: { id: primary.id },
      data: {
        content: mergedContent,
        searchText: computeSearchText(primary.title, mergedContent),
        status: "consolidated",
      },
    });
  }

  async retrieve(orgId: string, filters?: {
    type?: string;
    projectId?: string;
    repositoryId?: string;
    status?: string;
    confidence?: string;
    classification?: string;
    search?: string;
    onlyActive?: boolean;
    page?: number;
    limit?: number;
    recordEvent?: boolean;
    queryContext?: string;
  }) {
    const page = filters?.page ?? 1;
    const limit = filters?.limit ?? 20;
    const where: Record<string, unknown> = { organizationId: orgId };

    if (filters?.type) where.type = filters.type;
    if (filters?.projectId) where.projectId = filters.projectId;
    if (filters?.repositoryId) where.repositoryId = filters.repositoryId;
    if (filters?.status) where.status = filters.status;
    if (filters?.confidence) where.confidence = filters.confidence;
    if (filters?.classification) where.classification = filters.classification;
    if (filters?.onlyActive) {
      where.status = { notIn: ["expired", "archived"] };
    }
    if (filters?.search) {
      where.searchText = { contains: filters.search, mode: "insensitive" };
    }

    const [data, total] = await Promise.all([
      this.prisma.memory.findMany({
        where: where as any,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.memory.count({ where: where as any }),
    ]);

    if (filters?.recordEvent && data.length > 0) {
      for (const memory of data) {
        this.recordRetrievalEvent({
          memoryId: memory.id,
          organizationId: orgId,
          query: filters.search,
          context: filters.queryContext,
          source: "retrieve",
        }).catch(() => {});
      }
    }

    return { data, total, page, limit };
  }

  async semanticSearch(orgId: string, queryText: string, limit = 10) {
    try {
      const results = await this.prisma.$queryRawUnsafe<Record<string, unknown>[]>(
        `SELECT m.id, m.title, m.content, m.type, m.status, m.confidence,
                m.data_classification AS classification, m.source, m.source_version,
                m.organization_id, m.project_id, m.repository_id,
                m.created_at, m.updated_at,
                m.embedding <=> $2::vector AS distance
         FROM memories m
         WHERE m.organization_id = $1
           AND m.status NOT IN ('expired', 'archived')
         ORDER BY m.embedding <=> $2::vector
         LIMIT $3`,
        orgId,
        queryText,
        limit,
      );

      const mapped = (results ?? []).map((r) => ({
        ...r,
        distance: Number((r as any).distance ?? 1),
      }));

      for (const r of mapped) {
        this.recordRetrievalEvent({
          memoryId: (r as any).id as string,
          organizationId: orgId,
          query: queryText,
          relevanceScore: Number((r as any).distance ?? 1),
          source: "semantic",
        }).catch(() => {});
      }

      return mapped;
    } catch {
      return [];
    }
  }

  async findOne(id: string, orgId: string) {
    return this.prisma.memory.findFirst({
      where: { id, organizationId: orgId },
    });
  }

  async update(id: string, orgId: string, data: Record<string, unknown>) {
    return this.prisma.memory.updateMany({
      where: { id, organizationId: orgId },
      data,
    });
  }

  async version(id: string, orgId: string, newContent: string) {
    const memory = await this.prisma.memory.findFirst({
      where: { id, organizationId: orgId },
    });
    if (!memory) return null;

    const newVersion = (memory.version ?? 1) + 1;

    await this.prisma.memory.update({
      where: { id },
      data: {
        content: newContent,
        version: newVersion,
        searchText: computeSearchText(memory.title, newContent),
      },
    });

    return this.prisma.memory.findFirst({
      where: { id, organizationId: orgId },
    });
  }

  async detectConflicts(orgId: string) {
    const memories = await this.prisma.memory.findMany({
      where: { organizationId: orgId, status: { notIn: ["expired", "archived"] } },
      orderBy: { createdAt: "desc" },
    });

    const conflicts: Array<{
      memoryAId: string;
      memoryBId: string;
      description: string;
      conflictType: "duplication" | "contradiction" | "staleness";
    }> = [];

    for (let i = 0; i < memories.length; i++) {
      for (let j = i + 1; j < memories.length; j++) {
        const a = memories[i]!;
        const b = memories[j]!;

        if (a.type === b.type && a.title === b.title && a.id !== b.id) {
          conflicts.push({
            memoryAId: a.id,
            memoryBId: b.id,
            description: `Duplicate: "${a.title}" (${a.type})`,
            conflictType: "duplication",
          });
        }

        if (
          a.source &&
          b.source &&
          a.source === b.source &&
          a.sourceVersion !== b.sourceVersion
        ) {
          conflicts.push({
            memoryAId: a.id,
            memoryBId: b.id,
            description: `Stale version detected for source "${a.source}"`,
            conflictType: "staleness",
          });
        }
      }
    }

    return conflicts;
  }

  async approve(id: string, orgId: string, approverId: string) {
    const memory = await this.prisma.memory.findFirst({
      where: { id, organizationId: orgId },
    });
    if (!memory) return null;
    if (!isValidTransition(memory.status, "approved")) return null;

    return this.prisma.memory.update({
      where: { id },
      data: {
        status: "approved",
        author: approverId,
      },
    });
  }

  async archive(id: string, orgId: string) {
    return this.prisma.memory.updateMany({
      where: { id, organizationId: orgId },
      data: { status: "archived" },
    });
  }

  async expire(orgId: string) {
    const result = await this.prisma.memory.updateMany({
      where: {
        organizationId: orgId,
        expiresAt: { lte: new Date() },
        status: { not: "expired" },
      },
      data: { status: "expired" },
    });

    return result.count;
  }

  async exportMemories(orgId: string, filters?: {
    type?: string;
    projectId?: string;
    status?: string;
    confidence?: string;
  }) {
    const where: Record<string, unknown> = { organizationId: orgId };
    if (filters?.type) where.type = filters.type;
    if (filters?.projectId) where.projectId = filters.projectId;
    if (filters?.status) where.status = filters.status;
    if (filters?.confidence) where.confidence = filters.confidence;

    const memories = await this.prisma.memory.findMany({ where: where as any });
    return JSON.stringify(memories, null, 2);
  }

  async delete(id: string, orgId: string) {
    return this.prisma.memory.deleteMany({
      where: { id, organizationId: orgId },
    });
  }

  async recordRetrievalEvent(data: {
    memoryId: string;
    organizationId: string;
    query?: string;
    context?: string;
    relevanceScore?: number;
    wasUseful?: boolean;
    source?: string;
  }) {
    return this.prisma.retrievalEvent.create({
      data: {
        memoryId: data.memoryId,
        organizationId: data.organizationId,
        query: data.query ?? null,
        context: data.context ?? null,
        relevanceScore: data.relevanceScore ?? null,
        wasUseful: data.wasUseful ?? null,
        source: data.source ?? "retrieve",
      },
    });
  }

  async verifiableDelete(id: string, orgId: string): Promise<{
    deleted: boolean;
    contentHash: string;
    deletionKey: string;
  } | null> {
    const memory = await this.prisma.memory.findFirst({
      where: { id, organizationId: orgId },
    });
    if (!memory) return null;

    const contentHash = crypto
      .createHash("sha256")
      .update(memory.content)
      .digest("hex");

    const deletionKey = crypto.randomBytes(32).toString("hex");

    const proof = await this.prisma.deletionProof.create({
      data: {
        resourceType: "memory",
        resourceId: id,
        organizationId: orgId,
        contentHash,
        deletionKey,
      },
    });

    await this.prisma.memory.deleteMany({
      where: { id, organizationId: orgId },
    });

    return {
      deleted: true,
      contentHash,
      deletionKey: proof.deletionKey,
    };
  }
}

export { normalizeConfidence, normalizeClassification, isValidTransition };
