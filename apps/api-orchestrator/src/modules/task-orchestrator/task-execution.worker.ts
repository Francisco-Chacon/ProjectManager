import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Job } from "bullmq";
import { TaskOrchestratorService } from "./task-orchestrator.service";
import { randomUUID } from "crypto";

@Processor("task-execution")
export class TaskExecutionWorker extends WorkerHost {
  constructor(
    private readonly orchestrator: TaskOrchestratorService,
  ) {
    super();
  }

  async process(job: Job<{ taskId: string }>): Promise<{ completed: boolean; taskId: string; runId: string }> {
    const runId = randomUUID();
    await this.orchestrator.executeTask(job.data.taskId, runId);
    return { completed: true, taskId: job.data.taskId, runId };
  }
}
