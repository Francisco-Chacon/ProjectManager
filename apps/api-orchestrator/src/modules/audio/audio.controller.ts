import { Controller, Post, Body, UploadedFile, UseInterceptors, BadRequestException } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiTags, ApiConsumes, ApiBody } from "@nestjs/swagger";
import { AudioService } from "./audio.service";
import { TranscribeAudioDto } from "./dto/transcribe-audio.dto";
import type { CorrelationId } from "@inverai/contracts";

@ApiTags("Audio")
@Controller("audio")
export class AudioController {
  constructor(private readonly audioService: AudioService) {}

  @Post("transcribe")
  @UseInterceptors(FileInterceptor("file"))
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      properties: {
        file: { type: "string", format: "binary" },
        model: { type: "string" },
        language: { type: "string" },
        responseFormat: { type: "string", enum: ["json", "text", "srt", "vtt"] },
        temperature: { type: "number" },
      },
    },
  })
  async transcribe(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() dto: TranscribeAudioDto,
  ): Promise<Record<string, unknown>> {
    if (!file) {
      throw new BadRequestException("Audio file is required");
    }

    const result = await this.audioService.transcribe(
      file.buffer,
      file.mimetype,
      {
        model: dto.model,
        language: dto.language,
        responseFormat: dto.responseFormat,
        temperature: dto.temperature,
      },
      `audio-${Date.now()}` as CorrelationId,
    );

    return {
      text: result.text,
      language: result.language,
      durationSeconds: result.durationSeconds,
      segments: result.segments,
      model: dto.model ?? "openai/whisper-1",
    };
  }
}
