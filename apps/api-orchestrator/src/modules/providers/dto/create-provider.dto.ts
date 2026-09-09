import { IsString, IsOptional, IsObject } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class CreateProviderDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiProperty({ required: false, description: "Base URL del proveedor. Si se omite y el proveedor tiene preset conocido, se usa el preset." })
  @IsString()
  @IsOptional()
  baseUrl?: string;

  @ApiProperty()
  @IsString()
  apiKey: string;

  @ApiProperty({ required: false, default: {} })
  @IsObject()
  @IsOptional()
  config?: Record<string, unknown>;
}

export class UpdateProviderDto {
  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  baseUrl?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  apiKey?: string;

  @ApiProperty({ required: false })
  @IsObject()
  @IsOptional()
  config?: Record<string, unknown>;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  status?: string;

  @ApiProperty({ required: false, description: "Lock org key so users cannot change it" })
  @IsOptional()
  locked?: boolean;
}
