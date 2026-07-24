import { Module } from "@nestjs/common";
import { PrismaModule } from "../../common/database/prisma.module";
import { KeyResolverService } from "./key-resolver.service";
import { UserProviderKeysModule } from "../user-provider-keys/user-provider-key.module";
import { ProviderBlocksModule } from "../provider-blocks/provider-block.module";
import { CryptoService } from "../../common/crypto.service";

@Module({
  imports: [PrismaModule, UserProviderKeysModule, ProviderBlocksModule],
  providers: [KeyResolverService, CryptoService],
  exports: [KeyResolverService],
})
export class ProviderAccessModule {}
