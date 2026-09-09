import { ApiProperty } from "@nestjs/swagger";
import { IsOptional, IsString, IsNumber, IsEnum } from "class-validator";

export class TranscribeAudioDto {
  @ApiProperty({ description: "Model ID a utilizar" })
  @IsOptional()
  @IsString()
  model?: string;

  @ApiProperty({ description: "Proveedor para la transcripción" })
  @IsOptional()
  @IsString()
  provider?: string;

  @ApiProperty({ description: "Language code (ISO 639-1)" })
  @IsOptional()
  @IsString()
  language?: string;

  @ApiProperty({ enum: ["json", "text", "srt", "vtt"], description: "Response format" })
  @IsOptional()
  @IsEnum(["json", "text", "srt", "vtt"])
  responseFormat?: "json" | "text" | "srt" | "vtt";

  @ApiProperty({ description: "Temperature (0-1)" })
  @IsOptional()
  @IsNumber()
  temperature?: number;
}
