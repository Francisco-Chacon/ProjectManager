import { Module } from "@nestjs/common";
import { ProviderController } from "./provider.controller";
import { ProviderService } from "./provider.service";
import { ModelController } from "./model.controller";
import { ModelService } from "./model.service";
import { CryptoService } from "../../common/crypto.service";

@Module({
  controllers: [ProviderController, ModelController],
  providers: [ProviderService, ModelService, CryptoService],
  exports: [ProviderService],
})
export class ProviderModule {}
