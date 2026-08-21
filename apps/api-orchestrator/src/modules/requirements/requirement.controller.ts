import { Controller, Get, Post, Patch, Delete, Body, Param, Query, UseInterceptors, HttpCode, HttpStatus } from "@nestjs/common";import { ApiTags } from "@nestjs/swagger";
import { CacheInterceptor, CacheTTL } from "@nestjs/cache-manager";
import { RequirementService } from "./requirement.service";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Permissions } from "../../common/decorators/permissions.decorator";

@ApiTags("Requirements")
@Controller("requirements")
export class RequirementController {
  constructor(private readonly service: RequirementService) {}

  @Post()
  async create(
    @CurrentUser("organizationId") orgId: string,
    @CurrentUser("id") userId: string,
    @Body() dto: { projectId?: string; repositoryId?: string; conversationId: string; title: string; description: string; scope?: string; priority?: string; acceptanceCriteria?: string[] },
  ) {
    return this.service.create(orgId, dto.projectId, dto.conversationId, userId, {
      title: dto.title,
      description: dto.description,
      scope: dto.scope,
      priority: dto.priority,
      acceptanceCriteria: dto.acceptanceCriteria,
      repositoryId: dto.repositoryId,
    });
  }

  @Get()
  @UseInterceptors(CacheInterceptor)
  @CacheTTL(30)
  async findAll(
    @CurrentUser("organizationId") orgId: string,
    @Query() query: { status?: string; priority?: string; page?: string; limit?: string },
  ) {
    return this.service.findAll(orgId, {
      status: query.status,
      priority: query.priority,
      page: query.page ? parseInt(query.page) : undefined,
      limit: query.limit ? parseInt(query.limit) : undefined,
    });
  }

  @Get(":id")
  async findOne(
    @Param("id") id: string,
    @CurrentUser("organizationId") orgId: string,
  ) {
    return this.service.findOne(id, orgId);
  }

  @Patch(":id")
  async update(
    @Param("id") id: string,
    @CurrentUser("organizationId") orgId: string,
    @CurrentUser("id") userId: string,
    @Body() dto: { title?: string; description?: string; status?: string; priority?: string; acceptanceCriteria?: string[]; scope?: string },
  ) {
    return this.service.update(id, orgId, userId, dto);
  }

  @Post(":id/approve")
  async approve(
    @Param("id") id: string,
    @CurrentUser("organizationId") orgId: string,
    @CurrentUser("id") userId: string,
    @Body() dto: { repositoryFullName?: string; repositoryId?: string },
  ) {
    return this.service.approve(id, orgId, userId, { repositoryId: dto.repositoryId, repositoryFullName: dto.repositoryFullName });
  }

  @Post(":id/reject")
  async reject(
    @Param("id") id: string,
    @CurrentUser("organizationId") orgId: string,
    @CurrentUser("id") userId: string,
    @Body() dto: { reason?: string },
  ) {
    return this.service.reject(id, orgId, userId, dto.reason);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.OK)
  @Permissions("requirements:eliminar")
  async remove(
    @Param("id") id: string,
    @CurrentUser("organizationId") orgId: string,
  ) {
    return this.service.remove(id, orgId);
  }

  @Get(":id/issues/search")
  @Permissions("requirements:vincular_issue")
  async searchIssues(
    @Param("id") _id: string,
    @CurrentUser("organizationId") orgId: string,
    @Query("repo") repo: string,
    @Query("q") q?: string,
  ) {
    return this.service.searchIssues(orgId, repo, q);
  }

  @Post(":id/link-issue")
  @Permissions("requirements:vincular_issue")
  async linkIssue(
    @Param("id") id: string,
    @CurrentUser("organizationId") orgId: string,
    @Body() dto: { issueNumber: number; repoFullPath: string },
  ) {
    return this.service.linkExistingIssue(id, orgId, dto.repoFullPath, dto.issueNumber);
  }
}
