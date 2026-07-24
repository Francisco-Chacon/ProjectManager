import { Injectable, BadRequestException, PayloadTooLargeException, UnsupportedMediaTypeException } from "@nestjs/common";
import { OpenRouterAdapter } from "@inverai/provider-adapters";
import type { TranscriptionResult, CorrelationId } from "@inverai/contracts";

const ALLOWED_MIME_TYPES = ["audio/wav", "audio/mpeg", "audio/ogg", "audio/webm", "audio/mp4", "audio/x-wav", "audio/x-m4a"];
const MAX_FILE_SIZE = 25 * 1024 * 1024;

@Injectable()
export class AudioService {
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
  ): Promise<TranscriptionResult> {
    this.validateFile(mimeType, audioBuffer.length);

    const adapter = new OpenRouterAdapter();
    const result = await adapter.transcribeAudio(
      audioBuffer,
      {
        model: options.model ?? "openai/whisper-1",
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
