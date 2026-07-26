import { Controller, Post, Body } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { ScaffoldingService } from "./scaffolding.service";
import { CreateScaffoldDto } from "./dto/create-scaffold.dto";
import { Roles } from "../../common/decorators/roles.decorator";

@ApiTags("Scaffolding")
@Controller("scaffolding")
export class ScaffoldingController {
  constructor(private readonly scaffoldingService: ScaffoldingService) {}

  @Post("generate")
  @Roles("Administrador", "Desarrollador")
  async generate(@Body() dto: CreateScaffoldDto): Promise<Record<string, unknown>> {
    const result = await this.scaffoldingService.execute({
      name: dto.name,
      type: dto.type,
      language: dto.language,
      features: dto.features,
      targetPath: dto.targetPath,
      monorepo: dto.monorepo,
    });

    return {
      name: dto.name,
      type: dto.type,
      language: dto.language,
      files: result.files.map((f) => ({ path: f.path, content: f.content, size: f.content.length })),
      fileCount: result.files.length,
      summary: result.summary,
      writtenPaths: result.writtenPaths,
    };
  }
}
