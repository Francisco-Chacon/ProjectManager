import { Module } from "@nestjs/common";
import { RAGService } from "./rag.service";
import { CryptoService } from "../../common/crypto.service";
import { ProviderAccessModule } from "../provider-access/provider-access.module";

@Module({
  imports: [ProviderAccessModule],
  providers: [RAGService, CryptoService],
  exports: [RAGService],
})
export class RAGModule {}
