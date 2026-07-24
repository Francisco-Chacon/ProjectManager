import { Module, Global } from "@nestjs/common";
import { PrismaModule } from "../../common/database/prisma.module";
import { SkillOptMetricsService } from "./skillopt-metrics.service";

@Global()
@Module({
  imports: [PrismaModule],
  providers: [SkillOptMetricsService],
  exports: [SkillOptMetricsService],
})
export class SkillOptModule {}
