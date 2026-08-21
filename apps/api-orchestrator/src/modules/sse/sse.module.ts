import { Module } from "@nestjs/common";
import { SSEController } from "./sse.controller";
import { TaskOrchestratorModule } from "../task-orchestrator/task-orchestrator.module";

@Module({
  imports: [TaskOrchestratorModule],
  controllers: [SSEController],
})
export class SSEModule {}
