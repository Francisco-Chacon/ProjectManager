import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../common/database/prisma.service";

@Injectable()
export class AgentRunService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertTaskInOrg(taskId: string, orgId: string): Promise<void> {
    const task = await this.prisma.task.findFirst({
      where: { id: taskId, organizationId: orgId },
    });
    if (!task) throw new NotFoundException("Task not found in organization");
  }

  private async assertRunInOrg(runId: string, orgId: string): Promise<void> {
    const run = await this.prisma.agentRun.findUnique({ where: { id: runId } });
    if (!run) throw new NotFoundException("AgentRun not found");
    await this.assertTaskInOrg(run.taskId, orgId);
  }

  private async getOrgTaskIds(orgId: string): Promise<string[]> {
    const tasks = await this.prisma.task.findMany({
      where: { organizationId: orgId },
      select: { id: true },
    });
    return tasks.map((t) => t.id);
  }

  async create(
    orgId: string,
    data: {
      taskId: string;
      agentType: string;
      model: string;
      runId?: string;
      skills?: string[];
      tools?: string[];
    },
  ) {
    await this.assertTaskInOrg(data.taskId, orgId);
    return this.prisma.agentRun.create({
      data: {
        taskId: data.taskId,
        runId: data.runId ?? `run-${Date.now()}`,
        agentType: data.agentType,
        model: data.model,
        skills: (data.skills ?? []) as Prisma.InputJsonValue,
        tools: (data.tools ?? []) as Prisma.InputJsonValue,
      },
    });
  }

  async findByTask(orgId: string, taskId: string) {
    await this.assertTaskInOrg(taskId, orgId);
    return this.prisma.agentRun.findMany({
      where: { taskId },
      orderBy: { startedAt: "desc" },
    });
  }

  async findAll(orgId: string) {
    const taskIds = await this.getOrgTaskIds(orgId);
    if (taskIds.length === 0) return [];
    return this.prisma.agentRun.findMany({
      where: { taskId: { in: taskIds } },
      orderBy: { startedAt: "desc" },
    });
  }

  async findOne(id: string, orgId: string) {
    const run = await this.prisma.agentRun.findUnique({ where: { id } });
    if (!run) throw new NotFoundException("AgentRun not found");
    await this.assertTaskInOrg(run.taskId, orgId);
    return run;
  }

  async updateStatus(id: string, orgId: string, status: string, error?: string) {
    await this.assertRunInOrg(id, orgId);
    const data: Prisma.AgentRunUpdateInput = { status };
    if (status === "completed" || status === "failed") {
      data.finishedAt = new Date();
    }
    if (error) data.error = error;
    return this.prisma.agentRun.update({ where: { id }, data });
  }

  async addToolCall(
    orgId: string,
    runId: string,
    toolName: string,
    input: Record<string, unknown>,
  ) {
    await this.assertRunInOrg(runId, orgId);
    return this.prisma.toolCall.create({
      data: {
        agentRunId: runId,
        toolName,
        input: input as Prisma.InputJsonValue,
        status: "running",
      },
    });
  }

  async completeToolCall(
    orgId: string,
    toolCallId: string,
    status: string,
    output?: Record<string, unknown>,
    durationMs?: number,
  ) {
    const toolCall = await this.prisma.toolCall.findUnique({ where: { id: toolCallId } });
    if (!toolCall) throw new NotFoundException("ToolCall not found");
    await this.assertRunInOrg(toolCall.agentRunId, orgId);
    return this.prisma.toolCall.update({
      where: { id: toolCallId },
      data: {
        status,
        output: output as Prisma.InputJsonValue,
        durationMs: durationMs ?? 0,
      },
    });
  }
}
