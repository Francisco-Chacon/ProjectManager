import { Module } from "@nestjs/common";
import { ConversationController } from "./conversation.controller";
import { ConversationService } from "./conversation.service";
import { ChatAIController } from "./chat-ai.controller";
import { FileUploadService } from "./file-upload.service";
import { SettingsModule } from "../settings/settings.module";
import { BudgetModule } from "../budgets/budget.module";

@Module({
  imports: [SettingsModule, BudgetModule],
  controllers: [ConversationController, ChatAIController],
  providers: [ConversationService, FileUploadService],
})
export class ConversationModule {}
