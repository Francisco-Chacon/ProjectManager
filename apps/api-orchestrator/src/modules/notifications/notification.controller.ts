import { Controller, Get, Post, Param, Query } from "@nestjs/common";
import { ApiTags, ApiOperation } from "@nestjs/swagger";
import { NotificationService } from "./notification.service";
import { CurrentUser } from "../../common/decorators/current-user.decorator";

@ApiTags("Notifications")
@Controller("notifications")
export class NotificationController {
  constructor(private readonly service: NotificationService) {}

  @Get()
  @ApiOperation({ summary: "List notifications for current user" })
  async list(
    @CurrentUser() currentUser: Record<string, unknown>,
    @Query("unread") onlyUnread?: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    const orgId = currentUser["organizationId"] as string;
    const userId = currentUser["sub"] as string;
    return this.service.findByUser(orgId, userId, onlyUnread === "true", Number(page) || 1, Number(limit) || 50);
  }

  @Post(":id/read")
  @ApiOperation({ summary: "Mark notification as read" })
  async markRead(
    @Param("id") id: string,
    @CurrentUser() currentUser: Record<string, unknown>,
  ) {
    const orgId = currentUser["organizationId"] as string;
    const userId = currentUser["sub"] as string;
    return this.service.markRead(orgId, userId, id);
  }

  @Post("read-all")
  @ApiOperation({ summary: "Mark all notifications as read" })
  async markAllRead(@CurrentUser() currentUser: Record<string, unknown>) {
    const orgId = currentUser["organizationId"] as string;
    const userId = currentUser["sub"] as string;
    return this.service.markAllRead(orgId, userId);
  }
}
