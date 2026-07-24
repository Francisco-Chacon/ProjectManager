import { Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../../common/database/prisma.service";

export interface SkillOptMetricsData {
  organizationId: string;
  candidatesGenerated: number;
  modelsUsed: string[];
  durationMs: number;
  totalTokens: number;
  totalCostInCents: number;
  sourceCommit?: string;
  skillsProposed: Array<{
    name: string;
    description: string;
    tools: string[];
    confidence: number;
  }>;
}

@Injectable()
export class SkillOptMetricsService {
  private readonly logger = new Logger(SkillOptMetricsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async recordRun(data: SkillOptMetricsData): Promise<void> {
    await this.prisma.auditEvent.create({
      data: {
        organizationId: data.organizationId,
        action: "skillopt.run.completed",
        resourceType: "skillopt",
        resourceId: `skillopt-run-${Date.now()}`,
        metadata: {
          candidatesGenerated: data.candidatesGenerated,
          modelsUsed: data.modelsUsed,
          durationMs: data.durationMs,
          totalTokens: data.totalTokens,
          totalCostInCents: data.totalCostInCents,
          sourceCommit: data.sourceCommit,
          skillsProposed: data.skillsProposed,
        },
        correlationId: null,
      },
    });

    this.logger.log(
      `SkillOpt run recorded: ${data.candidatesGenerated} candidates, ${data.modelsUsed.join(", ")}, $${(data.totalCostInCents / 100).toFixed(2)}`,
    );
  }

  async recordCandidateGenerated(
    organizationId: string,
    skillName: string,
    model: string,
    tokensUsed: number,
  ): Promise<void> {
    await this.prisma.auditEvent.create({
      data: {
        organizationId,
        action: "skillopt.candidate.generated",
        resourceType: "skill",
        resourceId: skillName,
        metadata: {
          skillName,
          model,
          tokensUsed,
        },
        correlationId: null,
      },
    });
  }
}
