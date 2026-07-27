import { Module, Global } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { PrismaModule } from "../../common/database/prisma.module";
import { GraphifyWorker } from "./graphify.worker";

@Global()
@Module({
  imports: [
    PrismaModule,
    BullModule.registerQueue({ name: "graphify-analysis" }),
  ],
  providers: [GraphifyWorker],
  exports: [BullModule],
})
export class GraphifyModule {}
