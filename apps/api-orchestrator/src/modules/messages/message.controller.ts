import { Controller, Get, Post, Body, Param } from "@nestjs/common";
import { ApiTags, ApiOperation } from "@nestjs/swagger";
import { MessageService } from "./message.service";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { CreateMessageDto } from "./dto/create-message.dto";

@ApiTags("Messages")
@Controller("conversations/:conversationId/messages")
export class MessageController {
  constructor(private readonly messageService: MessageService) {}

  @Post()
  @ApiOperation({ summary: "Add a message to a conversation" })
  create(
    @CurrentUser("organizationId") orgId: string,
    @Param("conversationId") conversationId: string,
    @Body() dto: CreateMessageDto,
  ) {
    return this.messageService.create(orgId, conversationId, dto.role, dto.content, dto.metadata);
  }

  @Get()
  @ApiOperation({ summary: "List messages in a conversation" })
  findByConversation(
    @CurrentUser("organizationId") orgId: string,
    @Param("conversationId") conversationId: string,
  ) {
    return this.messageService.findByConversation(orgId, conversationId);
  }
}
