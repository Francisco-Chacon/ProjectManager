import { Module, Global } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { PrismaModule } from "../../common/database/prisma.module";
import { SkillOptMetricsService } from "./skillopt-metrics.service";
import { SkillOptWorker } from "./skillopt.worker";

@Global()
@Module({
  imports: [
    PrismaModule,
    BullModule.registerQueue({ name: "skillopt-generation" }),
  ],
  providers: [SkillOptMetricsService, SkillOptWorker],
  exports: [SkillOptMetricsService, BullModule],
})
export class SkillOptModule {}
