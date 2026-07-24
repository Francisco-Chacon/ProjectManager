import { Module } from "@nestjs/common";
import { PrismaModule } from "../../common/database/prisma.module";
import { UserProviderKeyController } from "./user-provider-key.controller";
import { UserProviderKeyService } from "./user-provider-key.service";
import { CryptoService } from "../../common/crypto.service";

@Module({
  imports: [PrismaModule],
  controllers: [UserProviderKeyController],
  providers: [UserProviderKeyService, CryptoService],
  exports: [UserProviderKeyService],
})
export class UserProviderKeysModule {}
