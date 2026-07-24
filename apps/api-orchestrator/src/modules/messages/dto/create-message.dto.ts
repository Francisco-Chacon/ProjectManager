import { IsString, IsOptional, IsObject } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class CreateMessageDto {
  @ApiProperty({ example: "user" })
  @IsString()
  role: string;

  @ApiProperty({ example: "Hello, I need help with..." })
  @IsString()
  content: string;

  @ApiProperty({ required: false, default: {} })
  @IsObject()
  @IsOptional()
  metadata?: Record<string, unknown>;
}
