import { Module } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { IngestionWorker } from "./ingestion.worker";
import { ConsolidationWorker } from "./consolidation.worker";

@Module({
  imports: [
    BullModule.registerQueue(
      { name: "document-ingestion" },
      { name: "memory-consolidation" },
    ),
  ],
  providers: [IngestionWorker, ConsolidationWorker],
})
export class WorkersModule {}
