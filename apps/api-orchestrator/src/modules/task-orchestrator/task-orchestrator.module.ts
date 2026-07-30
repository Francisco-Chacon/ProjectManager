import { Module, Global, FactoryProvider } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { PrismaModule } from "../../common/database/prisma.module";
import { BudgetModule } from "../budgets/budget.module";
import { CheckpointModule } from "../checkpoint/checkpoint.module";
import { NotificationsModule } from "../notifications/notification.module";
import { SettingsModule } from "../settings/settings.module";
import {
  TaskOrchestratorService,
  GIT_HOSTING_PORT_TOKEN,
} from "./task-orchestrator.service";
import { TaskExecutionWorker } from "./task-execution.worker";
import { RedisLockService } from "./redis-lock.service";
import { EventService } from "./event.service";
import { GitHubAdapter, GitHubTokenResolver } from "@inverai/github-adapter";
import { ForgejoAdapter } from "@inverai/forgejo-adapter";
import { GitHubUserTokenSource } from "../user-provider-keys/github-token-source";
import { CryptoService } from "../../common/crypto.service";

const GitHostingPortProvider: FactoryProvider = {
  provide: GIT_HOSTING_PORT_TOKEN,
  useFactory: (userTokenSource: GitHubUserTokenSource) => {
    const appId = process.env["GITHUB_APP_ID"];
    const privateKey = process.env["GITHUB_APP_PRIVATE_KEY"];

    if (appId && privateKey) {
      // GitHub (primary)
      const adapter = new GitHubAdapter({
        appId,
        privateKey: privateKey.replace(/\\n/g, "\n"),
        clientId: process.env["GITHUB_APP_CLIENT_ID"] ?? undefined,
        clientSecret: process.env["GITHUB_APP_CLIENT_SECRET"] ?? undefined,
      });
      const resolver = new GitHubTokenResolver(null, userTokenSource);
      adapter.setTokenResolver(resolver);
      return adapter;
    }

    const forgejoUrl = process.env["FORGEJO_URL"];
    const forgejoToken = process.env["FORGEJO_TOKEN"];
    if (forgejoUrl && forgejoToken) {
      // Forgejo (fallback)
      return new ForgejoAdapter({ baseUrl: forgejoUrl, token: forgejoToken });
    }

    return undefined;
  },
  inject: [GitHubUserTokenSource],
};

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
    GitHostingPortProvider,
    GitHubUserTokenSource,
    CryptoService,
  ],
  exports: [EventService, TaskOrchestratorService, RedisLockService],
})
export class TaskOrchestratorModule {}
