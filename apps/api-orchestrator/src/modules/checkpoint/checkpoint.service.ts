import { Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../../common/database/prisma.service";
import type { Prisma } from "@prisma/client";

export interface CheckpointData {
  phase: string;
  startedAt: string;
  updatedAt: string;
  context: Record<string, unknown>;
}

@Injectable()
export class CheckpointService {
  private readonly logger = new Logger(CheckpointService.name);

  constructor(private readonly prisma: PrismaService) {}

  async save(agentRunId: string, phase: string, context: Record<string, unknown> = {}): Promise<void> {
    const data: CheckpointData = {
      phase,
      startedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      context,
    };
    await this.prisma.agentRun.update({
      where: { id: agentRunId },
      data: { checkpoint: data as unknown as Prisma.InputJsonValue },
    });
    this.logger.debug(`Checkpoint saved for run ${agentRunId}: ${phase}`);
  }

  async get(agentRunId: string): Promise<CheckpointData | null> {
    const run = await this.prisma.agentRun.findUnique({
      where: { id: agentRunId },
      select: { checkpoint: true },
    });
    if (!run?.checkpoint) return null;
    return run.checkpoint as unknown as CheckpointData;
  }

  async clear(agentRunId: string): Promise<void> {
    await this.prisma.agentRun.update({
      where: { id: agentRunId },
      data: { checkpoint: null as unknown as Prisma.InputJsonValue },
    });
  }

  async findByTask(taskId: string): Promise<{ id: string; checkpoint: CheckpointData | null } | null> {
    const run = await this.prisma.agentRun.findFirst({
      where: { taskId, status: { in: ["running", "preparing", "pending"] } },
      select: { id: true, checkpoint: true },
      orderBy: { startedAt: "desc" },
    });
    if (!run) return null;
    return { id: run.id, checkpoint: run.checkpoint as unknown as CheckpointData | null };
  }
}
