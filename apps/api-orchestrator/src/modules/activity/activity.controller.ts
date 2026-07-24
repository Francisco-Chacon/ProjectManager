import { Controller, Get, Query } from "@nestjs/common";
import { ApiTags, ApiOperation } from "@nestjs/swagger";
import { ActivityService } from "./activity.service";
import { CurrentUser } from "../../common/decorators/current-user.decorator";

@ApiTags("Activity")
@Controller("activity")
export class ActivityController {
  constructor(private readonly service: ActivityService) {}

  @Get()
  @ApiOperation({ summary: "Get organization activity feed" })
  async getActivity(
    @CurrentUser() currentUser: Record<string, unknown>,
    @Query("limit") limit?: string,
  ) {
    const orgId = currentUser["organizationId"] as string;
    return this.service.getOrgActivity(orgId, Number(limit) || 50);
  }
}
