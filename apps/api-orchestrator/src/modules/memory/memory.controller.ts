import { Controller, Get, Post, Patch, Delete, Body, Param, Query } from "@nestjs/common";
import { ApiTags, ApiOperation } from "@nestjs/swagger";
import { MemoryService } from "./memory.service";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { CreateMemoryDto, UpdateMemoryDto } from "./dto/create-memory.dto";

@ApiTags("Memory")
@Controller("memory")
export class MemoryController {
  constructor(private readonly memoryService: MemoryService) {}

  @Post()
  @ApiOperation({ summary: "Capture a new memory" })
  capture(
    @CurrentUser("organizationId") orgId: string,
    @CurrentUser("id") userId: string,
    @Body() dto: CreateMemoryDto,
  ) {
    return this.memoryService.capture(orgId, { ...dto, author: userId });
  }

  @Get()
  @ApiOperation({ summary: "Retrieve memories with filters" })
  retrieve(
    @CurrentUser("organizationId") orgId: string,
    @Query("type") type?: string,
    @Query("projectId") projectId?: string,
    @Query("status") status?: string,
    @Query("search") search?: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    return this.memoryService.retrieve(orgId, {
      type,
      projectId,
      status,
      search,
      page: page ? parseInt(page) : undefined,
      limit: limit ? parseInt(limit) : undefined,
    });
  }

  @Get(":id")
  @ApiOperation({ summary: "Get a memory by ID" })
  findOne(
    @Param("id") id: string,
    @CurrentUser("organizationId") orgId: string,
  ) {
    return this.memoryService.findOne(id, orgId);
  }

  @Patch(":id")
  @ApiOperation({ summary: "Update a memory" })
  update(
    @Param("id") id: string,
    @CurrentUser("organizationId") orgId: string,
    @Body() dto: UpdateMemoryDto,
  ) {
    return this.memoryService.update(id, orgId, dto as Record<string, unknown>);
  }

  @Post(":id/archive")
  @ApiOperation({ summary: "Archive a memory" })
  archive(
    @Param("id") id: string,
    @CurrentUser("organizationId") orgId: string,
  ) {
    return this.memoryService.archive(id, orgId);
  }

  @Delete(":id")
  @ApiOperation({ summary: "Delete a memory" })
  delete(
    @Param("id") id: string,
    @CurrentUser("organizationId") orgId: string,
  ) {
    return this.memoryService.delete(id, orgId);
  }
}
