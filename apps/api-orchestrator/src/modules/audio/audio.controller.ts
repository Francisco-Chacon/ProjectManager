import { Controller, Post, Body, UploadedFile, UseInterceptors, BadRequestException } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiTags, ApiConsumes, ApiBody } from "@nestjs/swagger";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { AudioService } from "./audio.service";
import { AI_DEFAULTS } from "../../common/ai-config";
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
    @CurrentUser("organizationId") orgId: string,
  ): Promise<Record<string, unknown>> {
    if (!file) {
      throw new BadRequestException("Audio file is required");
    }

    const result = await this.audioService.transcribe(
      file.buffer,
      file.mimetype,
      {
        model: dto.model,
        provider: dto.provider,
        language: dto.language,
        responseFormat: dto.responseFormat,
        temperature: dto.temperature,
      },
      `audio-${Date.now()}` as CorrelationId,
      orgId,
    );

    return {
      text: result.text,
      language: result.language,
      durationSeconds: result.durationSeconds,
      segments: result.segments,
      model: dto.model ?? AI_DEFAULTS.transcription,
    };
  }
}
