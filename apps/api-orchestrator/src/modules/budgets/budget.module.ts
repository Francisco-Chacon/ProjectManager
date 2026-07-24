import { Module } from "@nestjs/common";
import { PrismaModule } from "../../common/database/prisma.module";
import { BudgetController } from "./budget.controller";
import { BudgetService } from "./budget.service";
import { UserBudgetController } from "./user-budget.controller";

@Module({
  imports: [PrismaModule],
  controllers: [BudgetController, UserBudgetController],
  providers: [BudgetService],
  exports: [BudgetService],
})
export class BudgetModule {}
