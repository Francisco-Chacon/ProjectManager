import { IsString, IsOptional, IsObject } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class CreateAgentRunDto {
  @ApiProperty()
  @IsString()
  taskId: string;

  @ApiProperty()
  @IsString()
  agentType: string;

  @ApiProperty()
  @IsString()
  model: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  runId?: string;
}

export class CreateToolCallDto {
  @ApiProperty()
  @IsString()
  toolName: string;

  @ApiProperty()
  @IsObject()
  input: Record<string, unknown>;
}
