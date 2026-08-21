import { Injectable, BadRequestException, PayloadTooLargeException, UnsupportedMediaTypeException } from "@nestjs/common";
import { exec } from "node:child_process";
import { writeFile, readFile, unlink, mkdtemp } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { OpenRouterAdapter, OpenAIDirectAdapter } from "@inverai/provider-adapters";
import type { TranscriptionResult, CorrelationId, CostInCents } from "@inverai/contracts";
import { SettingsService } from "../settings/settings.service";
import { AI_DEFAULTS } from "../../common/ai-config";

const ALLOWED_MIME_TYPES = ["audio/wav", "audio/mpeg", "audio/ogg", "audio/webm", "audio/mp4", "audio/x-wav", "audio/x-m4a"];
const MAX_FILE_SIZE = 25 * 1024 * 1024;
const WHISPER_LOCAL_URL = process.env["WHISPER_LOCAL_URL"];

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
    options: { model?: string; provider?: string; language?: string; responseFormat?: "json" | "text" | "srt" | "vtt"; temperature?: number },
    correlationId: CorrelationId,
    orgId?: string,
  ): Promise<TranscriptionResult> {
    this.validateFile(mimeType, audioBuffer.length);

    // Use local Whisper if available (free, offline)
    if (WHISPER_LOCAL_URL) {
      return this.transcribeLocal(audioBuffer, mimeType, options);
    }

    const provider = (options.provider ?? "openrouter").toLowerCase();

    if (provider === "openai") {
      const apiKey = orgId
        ? await this.settings.getRawValue(orgId, "api_keys", "openai_key")
        : process.env.OPENAI_API_KEY;
      const adapter = new OpenAIDirectAdapter({ apiKey: apiKey ?? undefined });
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

  private async transcribeLocal(
    audioBuffer: Buffer,
    _mimeType: string,
    options: { model?: string; language?: string },
  ): Promise<TranscriptionResult> {
    const tmpDir = await mkdtemp(join(tmpdir(), "whisper-"));
    const inputFile = join(tmpDir, "input.webm");
    const outputFile = join(tmpDir, "output.wav");

    try {
      await writeFile(inputFile, audioBuffer);

      await new Promise<void>((resolve, reject) => {
        exec(
          `ffmpeg -y -i "${inputFile}" -ar 16000 -ac 1 -f wav "${outputFile}"`,
          { timeout: 15000 },
          (err) => (err ? reject(err) : resolve()),
        );
      });

      const wavBuffer = await readFile(outputFile);

      const boundary = `------------------------${Date.now().toString(36)}`;
      const CRLF = "\r\n";
      const header = [
        `--${boundary}`,
        'Content-Disposition: form-data; name="file"; filename="audio.wav"',
        "Content-Type: application/octet-stream",
        "",
        "",
      ].join(CRLF);
      const footer = `${CRLF}--${boundary}--${CRLF}`;

      const body = Buffer.concat([
        Buffer.from(header, "utf-8"),
        wavBuffer,
        Buffer.from(footer, "utf-8"),
      ]);

      const url = new URL(`${WHISPER_LOCAL_URL}/inference`);
      if (options.language) url.searchParams.set("language", options.language);

      const response = await fetch(url.toString(), {
        method: "POST",
        headers: { "Content-Type": `multipart/form-data; boundary=${boundary}` },
        body,
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => "unknown error");
        console.error(`[Whisper] POST ${url.toString()} → ${response.status}: ${errText.slice(0, 300)}`);
        throw new BadRequestException(`Local whisper failed: ${errText}`);
      }

      const data = (await response.json()) as { text: string };

      return {
        text: data.text?.trim() ?? "",
        language: options.language ?? "es",
        durationSeconds: 0,
        segments: [],
        id: `local-${Date.now()}`,
        usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
        cost: { modelId: "whisper-local", providerId: "local", promptTokens: 0, completionTokens: 0, totalTokens: 0, costInCents: 0 as CostInCents },
      };
    } finally {
      unlink(inputFile).catch(() => {});
      unlink(outputFile).catch(() => {});
      // rmdir would fail if files still open, just leave the dir for OS cleanup
    }
  }
}
