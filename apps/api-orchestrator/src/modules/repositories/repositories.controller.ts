import { Controller, Get, Param, Delete } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { RepositoriesService } from "./repositories.service";
import { CurrentUser } from "../../common/decorators/current-user.decorator";

@ApiTags("Repositories")
@Controller("repositories")
export class RepositoriesController {
  constructor(private readonly service: RepositoriesService) {}

  @Get()
  async findAll(@CurrentUser("organizationId") orgId: string) {
    return this.service.findAll(orgId);
  }

  @Get(":id")
  async findOne(@Param("id") id: string, @CurrentUser("organizationId") orgId: string) {
    return this.service.findOne(id, orgId);
  }

  @Delete(":id")
  async remove(@Param("id") id: string, @CurrentUser("organizationId") orgId: string) {
    await this.service.remove(id, orgId);
    return { ok: true };
  }
}
