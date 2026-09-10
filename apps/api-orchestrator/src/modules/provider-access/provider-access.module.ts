import { Module } from "@nestjs/common";
import { PrismaModule } from "../../common/database/prisma.module";
import { KeyResolverService } from "./key-resolver.service";
import { ModelProviderRegistry } from "./model-provider.registry";
import { UserProviderKeysModule } from "../user-provider-keys/user-provider-key.module";
import { ProviderBlocksModule } from "../provider-blocks/provider-block.module";
import { CryptoService } from "../../common/crypto.service";

@Module({
  imports: [PrismaModule, UserProviderKeysModule, ProviderBlocksModule],
  providers: [KeyResolverService, ModelProviderRegistry, CryptoService],
  exports: [KeyResolverService, ModelProviderRegistry],
})
export class ProviderAccessModule {}
