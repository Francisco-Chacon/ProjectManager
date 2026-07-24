import { IsString, IsOptional, IsUUID, IsObject } from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class CreateTaskDto {
  @ApiProperty()
  @IsUUID()
  projectId: string;

  @ApiProperty()
  @IsUUID()
  repositoryId: string;

  @ApiProperty({ default: "modification" })
  @IsString()
  type: string;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  requirementId?: string;

  @ApiPropertyOptional({ default: {} })
  @IsObject()
  @IsOptional()
  config?: Record<string, unknown>;

  @ApiPropertyOptional({ description: "Branch base desde la cual crear la rama de trabajo (default: defaultBranch del repo)" })
  @IsString()
  @IsOptional()
  sourceBranch?: string;

  @ApiPropertyOptional({ description: "Branch destino del PR (default: defaultBranch del repo)" })
  @IsString()
  @IsOptional()
  targetBranch?: string;
}
