import { Module } from "@nestjs/common";
import { PrismaModule } from "../../common/database/prisma.module";
import { ProviderBlockController } from "./provider-block.controller";
import { ProviderBlockService } from "./provider-block.service";

@Module({
  imports: [PrismaModule],
  controllers: [ProviderBlockController],
  providers: [ProviderBlockService],
  exports: [ProviderBlockService],
})
export class ProviderBlocksModule {}
