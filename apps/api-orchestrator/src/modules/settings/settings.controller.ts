import { Controller, Get, Post, Body, Query, HttpCode, HttpStatus } from "@nestjs/common";
import { ApiTags, ApiOperation } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { SettingsService } from "./settings.service";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Permissions } from "../../common/decorators/permissions.decorator";

@ApiTags("Settings")
@Controller("admin/settings")
export class SettingsController {
  constructor(private readonly service: SettingsService) {}

  @Get()
  @Permissions("admin_settings:ver")
  @ApiOperation({ summary: "Get all settings for the organization" })
  async getAll(
    @CurrentUser("organizationId") orgId: string,
    @Query("group") group?: string,
  ) {
    return this.service.getAll(orgId, group);
  }

  @Post()
  @HttpCode(HttpStatus.OK)
  @Permissions("admin_settings:ver")
  @ApiOperation({ summary: "Update settings for a group" })
  async updateGroup(
    @CurrentUser("organizationId") orgId: string,
    @Body() body: { group: string; values: Record<string, string> },
  ) {
    return this.service.updateGroup(orgId, body.group, body.values);
  }

  @Post("seed")
  @HttpCode(HttpStatus.OK)
  @Permissions("admin_settings:ver")
  @ApiOperation({ summary: "Seed default settings for the organization" })
  async seedDefaults(@CurrentUser("organizationId") orgId: string) {
    await this.service.seedDefaults(orgId);
    return this.service.getAll(orgId);
  }

  @Post("test-email")
  @HttpCode(HttpStatus.OK)
  @Permissions("admin_settings:probar_email")
  @Throttle({ short: { limit: 5, ttl: 60000 } })
  @ApiOperation({ summary: "Send a test email using configured SMTP settings" })
  async testEmail(
    @CurrentUser("organizationId") orgId: string,
    @Body("to") to: string,
  ) {
    return this.service.sendTestEmail(orgId, to);
  }
}
