import { Injectable, BadRequestException, PayloadTooLargeException, UnsupportedMediaTypeException } from "@nestjs/common";
import { OpenRouterAdapter } from "@inverai/provider-adapters";
import type { TranscriptionResult, CorrelationId } from "@inverai/contracts";
import { SettingsService } from "../settings/settings.service";
import { AI_DEFAULTS } from "../../common/ai-config";

const ALLOWED_MIME_TYPES = ["audio/wav", "audio/mpeg", "audio/ogg", "audio/webm", "audio/mp4", "audio/x-wav", "audio/x-m4a"];
const MAX_FILE_SIZE = 25 * 1024 * 1024;

@Injectable()
export class AudioService {
  constructor(private readonly settings: SettingsService) {}

  validateFile(mimeType: string, size: number): void {
    if (!ALLOWED_MIME_TYPES.includes(mimeType)) {
      throw new UnsupportedMediaTypeException(
        `Unsupported audio format: ${mimeType}. Allowed: ${ALLOWED_MIME_TYPES.join(", ")}`,
      );
    }
    if (size > MAX_FILE_SIZE) {
      throw new PayloadTooLargeException(
        `Audio file too large: ${(size / 1024 / 1024).toFixed(1)}MB (max: 25MB)`,
      );
    }
  }

  async transcribe(
    audioBuffer: Buffer,
    mimeType: string,
    options: { model?: string; language?: string; responseFormat?: "json" | "text" | "srt" | "vtt"; temperature?: number },
    correlationId: CorrelationId,
    orgId?: string,
  ): Promise<TranscriptionResult> {
    this.validateFile(mimeType, audioBuffer.length);

    const apiKey = orgId
      ? await this.settings.getRawValue(orgId, "api_keys", "openrouter_key")
      : process.env.OPENROUTER_API_KEY;

    const adapter = new OpenRouterAdapter({ apiKey: apiKey ?? undefined });
    const result = await adapter.transcribeAudio(
      audioBuffer,
      {
        model: options.model ?? AI_DEFAULTS.transcription,
        language: options.language,
        responseFormat: options.responseFormat ?? "json",
        temperature: options.temperature,
      },
      correlationId,
    );

    if (!result.ok) {
      throw new BadRequestException(`Transcription failed: ${result.error.message}`);
    }

    return result.value;
  }
}
