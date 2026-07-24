import { ApiProperty } from "@nestjs/swagger";
import { IsString, IsEnum, IsArray, IsOptional, IsBoolean } from "class-validator";

export class CreateScaffoldDto {
  @ApiProperty({ description: "Project name (npm-style)" })
  @IsString()
  name: string;

  @ApiProperty({ enum: ["api", "web", "package", "service", "job", "monorepo"], description: "Project type" })
  @IsEnum(["api", "web", "package", "service", "job", "monorepo"])
  type: "api" | "web" | "package" | "service" | "job" | "monorepo";

  @ApiProperty({ enum: ["typescript", "python", "go"] })
  @IsEnum(["typescript", "python", "go"])
  language: "typescript" | "python" | "go";

  @ApiProperty({ description: "Features to include" })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  features?: string[];

  @ApiProperty({ description: "Target directory or repository" })
  @IsOptional()
  @IsString()
  targetPath?: string;

  @ApiProperty({ description: "Create as monorepo package" })
  @IsOptional()
  @IsBoolean()
  monorepo?: boolean;
}
