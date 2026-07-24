import { Module } from "@nestjs/common";
import { ProviderController } from "./provider.controller";
import { ProviderService } from "./provider.service";
import { ModelController } from "./model.controller";
import { ModelService } from "./model.service";
import { SettingsModule } from "../settings/settings.module";
import { CryptoService } from "../../common/crypto.service";

@Module({
  imports: [SettingsModule],
  controllers: [ProviderController, ModelController],
  providers: [ProviderService, ModelService, CryptoService],
})
export class ProviderModule {}
