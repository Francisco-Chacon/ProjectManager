import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Job } from "bullmq";
import { Logger } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { PrismaService } from "../../common/database/prisma.service";
import type { TrainingData } from "@inverai/skillopt-job";

interface SkillOptJobData {
  organizationId: string;
  triggeredBy: string;
}

interface WorkerResult {
  processed: number;
  candidates: number;
}

@Processor("skillopt-generation")
export class SkillOptWorker extends WorkerHost {
  private readonly logger = new Logger(SkillOptWorker.name);

  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async process(job: Job<SkillOptJobData>): Promise<WorkerResult> {
    const { organizationId, triggeredBy } = job.data;
    this.logger.log(`SkillOpt iniciado por ${triggeredBy} para org ${organizationId}`);

    const skills = await this.prisma.skill.findMany({
      where: { organizationId, status: "approved" },
    });

    if (skills.length === 0) {
      this.logger.log("No hay skills aprobadas para optimizar");
      return { processed: 0, candidates: 0 };
    }

    const { SkillOptService } = await import("@inverai/skillopt-job");
    const service = new SkillOptService();
    let candidates = 0;

    for (const skill of skills) {
      const trainingData = await this.buildTrainingData(skill);

      if (trainingData.length === 0) {
        this.logger.warn(`Skill ${skill.id} (${skill.name}) no tiene datos de entrenamiento — se saltea`);
        continue;
      }

      const result = await service.optimize(skill.id, trainingData);

      await this.prisma.auditEvent.create({
        data: {
          organizationId,
          action: "skillopt.candidate.generated",
          resourceType: "skill",
          resourceId: skill.id,
          newValue: {
            skillId: skill.id,
            skillName: skill.name,
            candidateVersion: result.candidateVersion,
            evidence: result.evidence,
            trainingStats: result.trainingStats,
          } as unknown as Prisma.InputJsonValue,
          metadata: {
            triggeredBy,
            jobId: job.id,
          } as unknown as Prisma.InputJsonValue,
          correlationId: `skillopt-${skill.id}-${Date.now()}`,
        },
      });

      await this.prisma.skill.update({
        where: { id: skill.id },
        data: { status: "draft" },
      });

      await this.prisma.skill.create({
        data: {
          organizationId,
          name: `${skill.name} (candidate v${result.candidateVersion})`,
          description: `Optimized candidate from SkillOpt\n\n${result.optimizedContent}`,
          version: skill.version + 1,
          source: "skillopt",
          status: "draft",
          tools: skill.tools as unknown as Prisma.InputJsonValue,
          permissions: skill.permissions as unknown as Prisma.InputJsonValue,
          createdBy: "skillopt",
        },
      });

      candidates++;
      this.logger.log(`Candidato generado para skill ${skill.name} — accuracy: ${result.evidence.afterMetrics.accuracy}`);
    }

    return { processed: skills.length, candidates };
  }

  private async buildTrainingData(skill: {
    id: string;
    name: string;
    description: string;
  }): Promise<TrainingData[]> {
    const recentRuns = await this.prisma.agentRun.findMany({
      where: {
        skills: { array_contains: skill.name },
        status: "completed",
      },
      orderBy: { startedAt: "desc" },
      take: 50,
    });

    if (recentRuns.length === 0) {
      return [];
    }

    const data: TrainingData[] = [];

    for (const run of recentRuns) {
      if (!run.artifacts) continue;

      const artifacts = run.artifacts as Record<string, unknown> | undefined;
      const summary = typeof artifacts?.["summary"] === "string" ? artifacts["summary"] : "";

      data.push({
        id: run.id,
        input: skill.description,
        expectedOutput: summary,
        skillId: skill.id,
        metadata: {
          model: run.model,
          totalTokens: run.totalTokens,
          promptTokens: run.promptTokens,
          completionTokens: run.completionTokens,
        },
        dataClassification: "internal",
      });
    }

    return data;
  }
}
