import { IsString, IsNumber, IsOptional, IsObject } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class CreateModelDto {
  @ApiProperty()
  @IsString()
  providerId: string;

  @ApiProperty()
  @IsString()
  name: string;

  @ApiProperty({ default: "default" })
  @IsString()
  @IsOptional()
  variant?: string;

  @ApiProperty()
  @IsString()
  type: string;

  @ApiProperty({ required: false, default: {} })
  @IsObject()
  @IsOptional()
  config?: Record<string, unknown>;

  @ApiProperty({ required: false, default: 0 })
  @IsNumber()
  @IsOptional()
  costPer1k?: number;
}

export class UpdateModelDto {
  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  variant?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  type?: string;

  @ApiProperty({ required: false })
  @IsObject()
  @IsOptional()
  config?: Record<string, unknown>;

  @ApiProperty({ required: false })
  @IsNumber()
  @IsOptional()
  costPer1k?: number;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  status?: string;
}
