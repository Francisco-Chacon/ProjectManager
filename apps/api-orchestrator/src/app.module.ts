import { Module, MiddlewareConsumer, NestModule } from "@nestjs/common";
import { APP_FILTER, APP_INTERCEPTOR } from "@nestjs/core";
import { ThrottlerModule } from "@nestjs/throttler";
import { CacheModule } from "@nestjs/cache-manager";
import { APP_GUARD } from "@nestjs/core";
import { AuthGuard } from "./common/guards/auth.guard";
import { RolesGuard } from "./common/guards/roles.guard";
import { PermissionsGuard } from "./common/guards/permissions.guard";
import { TenantThrottlerGuard } from "./common/guards/tenant-throttler.guard";
import { AllExceptionsFilter } from "./common/filters/all-exceptions.filter";
import { TimeoutInterceptor } from "./common/interceptors/timeout.interceptor";
import { PrismaModule } from "./common/database/prisma.module";
import { HealthModule } from "./health/health.module";
import { AuthModule } from "./modules/auth/auth.module";
import { ConversationModule } from "./modules/conversations/conversation.module";
import { MessageModule } from "./modules/messages/message.module";
import { RequirementModule } from "./modules/requirements/requirement.module";
import { TaskModule } from "./modules/tasks/task.module";
import { AgentRunModule } from "./modules/agent-runs/agent-run.module";
import { AdminModule } from "./modules/admin/admin.module";
import { BudgetModule } from "./modules/budgets/budget.module";
import { ProviderModule } from "./modules/providers/provider.module";
import { SkillModule } from "./modules/skills/skill.module";
import { AuditModule } from "./modules/audit/audit.module";
import { RepositoriesModule } from "./modules/repositories/repositories.module";
import { MemoryModule } from "./modules/memory/memory.module";
import { RAGModule } from "./modules/rag/rag.module";
import { AIModule } from "./modules/ai/ai.module";
import { AudioModule } from "./modules/audio/audio.module";
import { ScaffoldingModule } from "./modules/scaffolding/scaffolding.module";
import { MetricsModule } from "./modules/metrics/metrics.module";
import { SettingsModule } from "./modules/settings/settings.module";
import { SSEModule } from "./modules/sse";
import { UserRepositoriesModule } from "./modules/user-repositories/user-repository.module";
import { UsersModule } from "./modules/users/users.module";
import { WebhooksModule } from "./modules/webhooks/webhooks.module";
import { CheckpointModule } from "./modules/checkpoint/checkpoint.module";
// import { GraphifyModule } from "./modules/graphify"; // TEMP: disabled due to ESM build issues
import { SkillOptModule } from "./modules/skillopt/skillopt.module";
import { WorkersModule } from "./modules/workers";
import { RateLimitModule } from "./modules/rate-limit/rate-limit.module";
import { NotificationsModule } from "./modules/notifications/notification.module";
import { ActivityModule } from "./modules/activity/activity.module";
import { UserProviderKeysModule } from "./modules/user-provider-keys/user-provider-key.module";
import { ProviderBlocksModule } from "./modules/provider-blocks/provider-block.module";
import { ProviderAccessModule } from "./modules/provider-access/provider-access.module";
import { TaskOrchestratorModule } from "./modules/task-orchestrator";
import { BullModule } from "@nestjs/bullmq";
import { CorrelationIdMiddleware } from "./common/middleware/correlation-id.middleware";
import { RequestLoggerMiddleware } from "./common/middleware/request-logger.middleware";

@Module({
  imports: [
    PrismaModule,
    ThrottlerModule.forRoot([
      { name: "short", ttl: 1_000, limit: Number(process.env["THROTTLER_SHORT_LIMIT"]) || 10 },
      { name: "medium", ttl: 10_000, limit: Number(process.env["THROTTLER_MEDIUM_LIMIT"]) || 50 },
      { name: "long", ttl: 60_000, limit: Number(process.env["THROTTLER_LONG_LIMIT"]) || 200 },
    ]),
    HealthModule,
    AuthModule,
    ConversationModule,
    MessageModule,
    RequirementModule,
    TaskModule,
    AgentRunModule,
    AdminModule,
    BudgetModule,
    ProviderModule,
    SkillModule,
    AuditModule,
    RepositoriesModule,
    MemoryModule,
    RAGModule,
    AIModule,
    AudioModule,
    ScaffoldingModule,
    MetricsModule,
    SettingsModule,
    SSEModule,
    WebhooksModule,
    CheckpointModule,
    // GraphifyModule, // TEMP: disabled
    SkillOptModule,
    UsersModule,
    UserRepositoriesModule,
    RateLimitModule,
    NotificationsModule,
    ActivityModule,
    UserProviderKeysModule,
    ProviderBlocksModule,
    ProviderAccessModule,
    TaskOrchestratorModule,
    CacheModule.register({ ttl: 30_000, isGlobal: true }),
    BullModule.forRoot({
      connection: {
        host: process.env["REDIS_HOST"] || "localhost",
        port: Number(process.env["REDIS_PORT"] ?? 6379),
        password: process.env["REDIS_PASSWORD"] ?? undefined,
      },
    }),
    WorkersModule,
  ],
  providers: [
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    { provide: APP_INTERCEPTOR, useClass: TimeoutInterceptor },
    { provide: APP_GUARD, useClass: TenantThrottlerGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(CorrelationIdMiddleware, RequestLoggerMiddleware)
      .forRoutes("*");
  }
}
