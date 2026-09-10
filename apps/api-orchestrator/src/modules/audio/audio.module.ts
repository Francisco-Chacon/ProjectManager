import { Module } from "@nestjs/common";
import { AudioController } from "./audio.controller";
import { AudioService } from "./audio.service";
import { ProviderModule } from "../providers/provider.module";
import { ProviderAccessModule } from "../provider-access/provider-access.module";

@Module({
  imports: [ProviderModule, ProviderAccessModule],
  controllers: [AudioController],
  providers: [AudioService],
  exports: [AudioService],
})
export class AudioModule {}
