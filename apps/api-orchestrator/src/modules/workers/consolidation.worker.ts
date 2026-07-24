import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Job } from "bullmq";
import { PrismaService } from "../../common/database/prisma.service";

interface ConsolidationJobData {
  orgId: string;
  correlationId?: string;
}

@Processor("memory-consolidation")
export class ConsolidationWorker extends WorkerHost {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async process(job: Job<ConsolidationJobData>): Promise<{
    consolidated: boolean;
    processedMemories: number;
    expiredCount: number;
    conflictsFound: number;
  }> {
    const { orgId } = job.data;

    const expiredCount = await this.expireStaleMemories(orgId);
    const conflicts = await this.detectAndMarkConflicts(orgId);
    const merged = await this.mergeDuplicates(orgId);

    return {
      consolidated: true,
      processedMemories: merged + expiredCount,
      expiredCount,
      conflictsFound: conflicts.length,
    };
  }

  private async expireStaleMemories(orgId: string) {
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

  private async detectAndMarkConflicts(orgId: string) {
    const memories = await this.prisma.memory.findMany({
      where: {
        organizationId: orgId,
        status: { notIn: ["expired", "archived"] },
      },
      orderBy: { createdAt: "desc" },
    });

    const conflicts: Array<{ memoryAId: string; memoryBId: string }> = [];

    for (let i = 0; i < memories.length; i++) {
      for (let j = i + 1; j < memories.length; j++) {
        const a = memories[i]!;
        const b = memories[j]!;

        if (
          a.type === b.type &&
          a.title === b.title &&
          a.id !== b.id
        ) {
          await this.prisma.memory.update({
            where: { id: a.id },
            data: { status: "conflicting" },
          });
          conflicts.push({ memoryAId: a.id, memoryBId: b.id });
        }
      }
    }

    return conflicts;
  }

  private async mergeDuplicates(orgId: string) {
    const memories = await this.prisma.memory.findMany({
      where: {
        organizationId: orgId,
        status: "conflicting",
      },
      orderBy: [{ type: "asc" }, { title: "asc" }, { version: "desc" }],
    });

    const groups = new Map<string, typeof memories>();
    for (const m of memories) {
      const key = `${m.type}:${m.title}`;
      const group = groups.get(key) ?? [];
      group.push(m);
      groups.set(key, group);
    }

    let merged = 0;
    for (const [, group] of groups) {
      if (group.length < 2) continue;
      const primary = group[0]!;
      const rest = group.slice(1);

      const mergedContent = [
        primary.content,
        ...rest.map((r) => `---\n${r.content}`),
      ].join("\n\n");

      await this.prisma.memory.update({
        where: { id: primary.id },
        data: {
          content: mergedContent,
          status: "consolidated",
        },
      });

      for (const r of rest) {
        await this.prisma.memory.update({
          where: { id: r.id },
          data: { status: "archived" },
        });
      }
      merged++;
    }

    return merged;
  }
}
