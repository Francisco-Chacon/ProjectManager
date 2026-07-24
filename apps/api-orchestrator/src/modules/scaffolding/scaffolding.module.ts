import { Module } from "@nestjs/common";
import { ScaffoldingController } from "./scaffolding.controller";
import { ScaffoldingService } from "./scaffolding.service";

@Module({
  controllers: [ScaffoldingController],
  providers: [ScaffoldingService],
  exports: [ScaffoldingService],
})
export class ScaffoldingModule {}
