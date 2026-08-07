import { Controller, Get, Post, Patch, Delete, Body, Param, HttpCode, HttpStatus } from "@nestjs/common";
import { ApiTags, ApiOperation } from "@nestjs/swagger";
import { UserRepositoryService } from "./user-repository.service";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Permissions } from "../../common/decorators/permissions.decorator";

@ApiTags("User Repositories")
@Controller("user-repositories")
export class UserRepositoryController {
  constructor(private readonly service: UserRepositoryService) {}

  @Post()
  @Permissions("admin_repositories:ver")
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: "Assign a repository to a user" })
  async assign(
    @Body() body: { userId: string; repositoryId: string; permission: string },
    @CurrentUser() currentUser: Record<string, unknown>,
  ) {
    const orgId = currentUser["organizationId"] as string;
    const userId = currentUser["sub"] as string;
    return this.service.assign(orgId, body.userId, body.repositoryId, body.permission ?? "read", userId);
  }

  @Patch(":id")
  @Permissions("admin_repositories:ver")
  @ApiOperation({ summary: "Update user-repository permission" })
  async update(
    @Param("id") id: string,
    @Body() body: { permission: string },
    @CurrentUser() currentUser: Record<string, unknown>,
  ) {
    const orgId = currentUser["organizationId"] as string;
    const userId = currentUser["sub"] as string;
    return this.service.updatePermission(orgId, id, body.permission, userId);
  }

  @Delete(":id")
  @Permissions("admin_repositories:ver")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Remove user-repository assignment" })
  async remove(
    @Param("id") id: string,
    @CurrentUser() currentUser: Record<string, unknown>,
  ) {
    const orgId = currentUser["organizationId"] as string;
    const userId = currentUser["sub"] as string;
    await this.service.remove(orgId, id, userId);
  }

  @Get("user/:userId")
  @ApiOperation({ summary: "List repositories assigned to a user" })
  async findByUser(
    @Param("userId") userId: string,
    @CurrentUser("organizationId") orgId: string,
  ) {
    return this.service.findByUser(orgId, userId);
  }

  @Get("repository/:repositoryId")
  @Permissions("admin_repositories:ver")
  @ApiOperation({ summary: "List users assigned to a repository" })
  async findByRepository(
    @Param("repositoryId") repositoryId: string,
    @CurrentUser("organizationId") orgId: string,
  ) {
    return this.service.findByRepository(orgId, repositoryId);
  }

  @Get()
  @ApiOperation({ summary: "List all assignments in the organization" })
  async findByOrg(@CurrentUser("organizationId") orgId: string) {
    return this.service.findByOrg(orgId);
  }
}
