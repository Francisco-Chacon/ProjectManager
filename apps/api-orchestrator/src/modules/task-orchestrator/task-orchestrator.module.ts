import { Module, Global } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { PrismaModule } from "../../common/database/prisma.module";
import { BudgetModule } from "../budgets/budget.module";
import { CheckpointModule } from "../checkpoint/checkpoint.module";
import { NotificationsModule } from "../notifications/notification.module";
import { SettingsModule } from "../settings/settings.module";
import {
  TaskOrchestratorService,
} from "./task-orchestrator.service";
import { TaskExecutionWorker } from "./task-execution.worker";
import { RedisLockService } from "./redis-lock.service";
import { EventService } from "./event.service";
import { GitProviderRegistry } from "./git-provider.registry";
import { GitHubUserTokenSource } from "../user-provider-keys/github-token-source";
import { CryptoService } from "../../common/crypto.service";

@Global()
@Module({
  imports: [
    PrismaModule,
    CheckpointModule,
    BullModule.registerQueue({ name: "task-execution" }),
    BudgetModule,
    NotificationsModule,
    SettingsModule,
  ],
  providers: [
    TaskOrchestratorService,
    TaskExecutionWorker,
    RedisLockService,
    EventService,
    GitProviderRegistry,
    GitHubUserTokenSource,
    CryptoService,
  ],
  exports: [EventService, TaskOrchestratorService, RedisLockService, GitProviderRegistry],
})
export class TaskOrchestratorModule {}
