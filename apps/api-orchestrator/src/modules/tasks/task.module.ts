import { Module } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { PrismaModule } from "../../common/database/prisma.module";
import { TaskController } from "./task.controller";
import { TaskService } from "./task.service";
import { UserRepositoriesModule } from "../user-repositories/user-repository.module";
import { NotificationsModule } from "../notifications/notification.module";
import { BudgetModule } from "../budgets/budget.module";

@Module({
  imports: [
    BullModule.registerQueue({ name: "task-execution" }),
    PrismaModule,
    UserRepositoriesModule,
    NotificationsModule,
    BudgetModule,
  ],
  controllers: [TaskController],
  providers: [TaskService],
  exports: [TaskService],
})
export class TaskModule {}
