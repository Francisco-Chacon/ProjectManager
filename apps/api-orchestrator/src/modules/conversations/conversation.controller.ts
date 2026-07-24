import { Controller, Get, Post, Patch, Delete, Body, Param, UseInterceptors } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { CacheInterceptor, CacheTTL } from "@nestjs/cache-manager";
import { ConversationService } from "./conversation.service";
import { CurrentUser } from "../../common/decorators/current-user.decorator";

@ApiTags("Conversations")
@Controller("conversations")
export class ConversationController {
  constructor(private readonly service: ConversationService) {}

  @Post()
  async create(@CurrentUser("id") userId: string, @CurrentUser("organizationId") orgId: string, @Body() dto: { projectId?: string; title?: string }) {
    return this.service.create(orgId, userId, dto.projectId, dto.title);
  }

  @Get()
  @UseInterceptors(CacheInterceptor)
  @CacheTTL(30)
  async findAll(@CurrentUser("organizationId") orgId: string) {
    return this.service.findAll(orgId);
  }

  @Get(":id")
  async findOne(@Param("id") id: string, @CurrentUser("organizationId") orgId: string) {
    return this.service.findOne(id, orgId);
  }

  @Patch(":id")
  async update(@Param("id") id: string, @CurrentUser("organizationId") orgId: string, @Body() dto: { title?: string; status?: string }) {
    return this.service.update(id, orgId, dto);
  }

  @Delete(":id")
  async delete(@Param("id") id: string, @CurrentUser("organizationId") orgId: string) {
    return this.service.delete(id, orgId);
  }
}
