import { IsString, IsOptional, IsArray } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class CreateSkillDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiProperty()
  @IsString()
  description: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  source?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  sourceUrl?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  sourceCommit?: string;

  @ApiProperty({ required: false, default: [] })
  @IsArray()
  @IsOptional()
  tools?: string[];

  @ApiProperty({ required: false, default: [] })
  @IsArray()
  @IsOptional()
  permissions?: string[];
}

export class UpdateSkillDto {
  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  source?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  sourceUrl?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  sourceCommit?: string;

  @ApiProperty({ required: false })
  @IsArray()
  @IsOptional()
  tools?: string[];

  @ApiProperty({ required: false })
  @IsArray()
  @IsOptional()
  permissions?: string[];
}

export class ReviewSkillDto {
  @ApiProperty()
  @IsString()
  reviewedBy: string;

  @ApiProperty({ default: "review" })
  @IsString()
  @IsOptional()
  status?: string;
}

export class ApproveSkillDto {
  @ApiProperty()
  @IsString()
  approvedBy: string;
}
