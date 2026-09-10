import { Module } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { IngestionWorker } from "./ingestion.worker";
import { ConsolidationWorker } from "./consolidation.worker";
import { CryptoService } from "../../common/crypto.service";
import { ProviderAccessModule } from "../provider-access/provider-access.module";

@Module({
  imports: [
    BullModule.registerQueue(
      { name: "document-ingestion" },
      { name: "memory-consolidation" },
    ),
    ProviderAccessModule,
  ],
  providers: [IngestionWorker, ConsolidationWorker, CryptoService],
})
export class WorkersModule {}
