import { Controller, Get, Post, Delete, Param, Body } from "@nestjs/common";
import { ApiTags, ApiOperation } from "@nestjs/swagger";
import { ProviderBlockService } from "./provider-block.service";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Permissions } from "../../common/decorators/permissions.decorator";

@ApiTags("Provider Blocks")
@Controller("provider-blocks")
export class ProviderBlockController {
  constructor(private readonly service: ProviderBlockService) {}

  @Get()
  @Permissions("admin_providers:ver")
  @ApiOperation({ summary: "List all provider blocks" })
  async list(@CurrentUser("organizationId") orgId: string) {
    return this.service.listBlocks(orgId);
  }

  @Get("user/:userId")
  @Permissions("admin_providers:ver")
  @ApiOperation({ summary: "List blocks for a user" })
  async userBlocks(@Param("userId") userId: string, @CurrentUser("organizationId") orgId: string) {
    return this.service.listUserBlocks(orgId, userId);
  }

  @Post()
  @Permissions("admin_providers:ver")
  @ApiOperation({ summary: "Block a user from using a provider" })
  async block(
    @CurrentUser() user: Record<string, unknown>,
    @Body() body: { userId: string; provider: string; reason?: string },
  ) {
    return this.service.block(user["organizationId"] as string, body.userId, body.provider, user["sub"] as string, body.reason);
  }

  @Delete(":userId/:provider")
  @Permissions("admin_providers:ver")
  @ApiOperation({ summary: "Unblock a user for a provider" })
  async unblock(
    @Param("userId") userId: string,
    @Param("provider") provider: string,
    @CurrentUser("organizationId") orgId: string,
  ) {
    return this.service.unblock(orgId, userId, provider);
  }
}
