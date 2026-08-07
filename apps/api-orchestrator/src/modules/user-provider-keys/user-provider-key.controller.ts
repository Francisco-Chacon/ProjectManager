import { Controller, Get, Post, Delete, Param, Body } from "@nestjs/common";
import { ApiTags, ApiOperation } from "@nestjs/swagger";
import { UserProviderKeyService } from "./user-provider-key.service";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Permissions } from "../../common/decorators/permissions.decorator";

@ApiTags("User Provider Keys")
@Controller("user/provider-keys")
export class UserProviderKeyController {
  constructor(private readonly service: UserProviderKeyService) {}

  @Get()
  @ApiOperation({ summary: "List your provider API keys" })
  async list(@CurrentUser() user: Record<string, unknown>) {
    return this.service.findByUser(user["organizationId"] as string, user["sub"] as string);
  }

  @Post()
  @ApiOperation({ summary: "Add or update your API key for a provider" })
  async upsert(
    @CurrentUser() user: Record<string, unknown>,
    @Body() body: { provider: string; apiKey: string; label?: string },
  ) {
    return this.service.create(user["organizationId"] as string, user["sub"] as string, body.provider, body.apiKey, body.label);
  }

  @Delete(":provider")
  @ApiOperation({ summary: "Delete your API key for a provider" })
  async remove(
    @Param("provider") provider: string,
    @CurrentUser() user: Record<string, unknown>,
  ) {
    return this.service.remove(user["organizationId"] as string, user["sub"] as string, provider);
  }
}
