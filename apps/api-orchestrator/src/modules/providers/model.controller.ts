import { Controller, Get, Post, Patch, Delete, Body, Param } from "@nestjs/common";
import { ApiTags, ApiOperation } from "@nestjs/swagger";
import { ModelService } from "./model.service";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { CreateModelDto, UpdateModelDto } from "./dto/create-model.dto";

@ApiTags("Models")
@Controller("models")
export class ModelController {
  constructor(private readonly modelService: ModelService) {}

  @Post()
  @ApiOperation({ summary: "Create an AI model" })
  create(
    @CurrentUser("organizationId") orgId: string,
    @Body() dto: CreateModelDto,
  ) {
    return this.modelService.create(orgId, dto);
  }

  @Get()
  @ApiOperation({ summary: "List models in organization" })
  findAll(@CurrentUser("organizationId") orgId: string) {
    return this.modelService.findAll(orgId);
  }

  @Get(":id")
  @ApiOperation({ summary: "Get a model by ID" })
  findOne(
    @Param("id") id: string,
    @CurrentUser("organizationId") orgId: string,
  ) {
    return this.modelService.findOne(id, orgId);
  }

  @Patch(":id")
  @ApiOperation({ summary: "Update a model" })
  update(
    @Param("id") id: string,
    @CurrentUser("organizationId") orgId: string,
    @Body() dto: UpdateModelDto,
  ) {
    return this.modelService.update(id, orgId, dto as Record<string, unknown>);
  }

  @Delete(":id")
  @ApiOperation({ summary: "Disable a model" })
  remove(
    @Param("id") id: string,
    @CurrentUser("organizationId") orgId: string,
  ) {
    return this.modelService.remove(id, orgId);
  }
}
