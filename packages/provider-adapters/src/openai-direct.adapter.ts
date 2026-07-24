import type {
  ChatMessage,
  ChatOptions,
  ChatResponse,
  CorrelationId,
  EmbeddingOptions,
  EmbeddingResult,
  MultimodalMessage,
  MultimodalOptions,
  MultimodalResult,
  ModelSelectionCriteria,
  TranscriptionOptions,
  TranscriptionResult,
  Result,
  TokenUsage,
  ChatChoice,
  ToolCall,
  ChatRole,
} from "@inverai/contracts";
import { BaseProviderAdapter } from "./base-provider.adapter";
import {
  ok,
  err,
  errMessage,
  computeCost,
  sanitizeHeadersForLog,
} from "./utils";

interface PricingTier {
  readonly input: number;
  readonly output: number;
}

const BASE_URL = "https://api.openai.com/v1";
const DEFAULT_INPUT_PRICE = 2.5;
const DEFAULT_OUTPUT_PRICE = 10.0;
const CHAT_TIMEOUT_MS = 60_000;
const EMBEDDING_TIMEOUT_MS = 120_000;
const TRANSCRIPTION_TIMEOUT_MS = 120_000;
const MULTIMODAL_TIMEOUT_MS = 60_000;

const MODEL_PRICING: Record<string, PricingTier> = {
  "gpt-4o": { input: 2.5, output: 10.0 },
  "gpt-4o-mini": { input: 0.15, output: 0.6 },
  "gpt-4-turbo": { input: 10.0, output: 30.0 },
  "gpt-4": { input: 30.0, output: 60.0 },
  "gpt-3.5-turbo": { input: 0.5, output: 1.5 },
  "o1": { input: 15.0, output: 60.0 },
  "o1-mini": { input: 3.0, output: 12.0 },
  "o3-mini": { input: 1.1, output: 4.4 },
  "whisper-1": { input: 0.006, output: 0.0 },
  "text-embedding-3-small": { input: 0.02, output: 0.0 },
  "text-embedding-3-large": { input: 0.13, output: 0.0 },
  "text-embedding-ada-002": { input: 0.1, output: 0.0 },
};

const CHAT_MODELS: ReadonlySet<string> = new Set([
  "gpt-4o",
  "gpt-4o-mini",
  "gpt-4-turbo",
  "gpt-4",
  "gpt-3.5-turbo",
  "o1",
  "o1-mini",
  "o3-mini",
]);

const EMBEDDING_MODELS: ReadonlySet<string> = new Set([
  "text-embedding-3-small",
  "text-embedding-3-large",
  "text-embedding-ada-002",
]);

const TRANSCRIPTION_MODELS: ReadonlySet<string> = new Set(["whisper-1"]);

const VISION_MODELS: ReadonlySet<string> = new Set([
  "gpt-4o",
  "gpt-4o-mini",
  "gpt-4-turbo",
]);

function getPricing(modelId: string): PricingTier {
  return MODEL_PRICING[modelId] ?? {
    input: DEFAULT_INPUT_PRICE,
    output: DEFAULT_OUTPUT_PRICE,
  };
}

function parseUsage(
  data: Record<string, unknown>,
  modelId: string,
  providerId: string,
): { usage: TokenUsage; cost: ReturnType<typeof computeCost> } {
  const usageData = (data.usage as Record<string, number>) ?? {};
  const usage: TokenUsage = {
    promptTokens: usageData.prompt_tokens ?? 0,
    completionTokens: usageData.completion_tokens ?? 0,
    totalTokens: usageData.total_tokens ?? 0,
  };
  const pricing = getPricing(modelId);
  const cost = computeCost(
    modelId,
    providerId,
    usage,
    pricing.input,
    pricing.output,
  );
  return { usage, cost };
}

function mapToolCalls(
  raw: Array<Record<string, unknown>> | undefined,
): ToolCall[] | undefined {
  if (!raw || raw.length === 0) return undefined;
  return raw.map((tc) => {
    const func = (tc.function as Record<string, string>) ?? {};
    return {
      id: (tc.id as string) ?? "",
      type: "function" as const,
      function: {
        name: func.name ?? "",
        arguments: func.arguments ?? "",
      },
    };
  });
}

function mapChoices(
  choicesRaw: Array<Record<string, unknown>> | undefined,
): ChatChoice[] {
  if (!choicesRaw || choicesRaw.length === 0) return [];
  return choicesRaw.map((choice, index) => {
    const msg = (choice.message as Record<string, unknown>) ?? {};
    const role = (msg.role as ChatRole) ?? "assistant";
    const content = (msg.content as string) ?? "";
    const finishReason =
      (choice.finish_reason as ChatChoice["finishReason"]) ?? null;
    const toolCalls = mapToolCalls(
      msg.tool_calls as Array<Record<string, unknown>> | undefined,
    );

    return {
      index,
      message: { role, content },
      finishReason,
      ...(toolCalls ? { toolCalls } : {}),
    };
  });
}

function buildChatBody(
  messages: ChatMessage[],
  options: ChatOptions,
): Record<string, unknown> {
  const body: Record<string, unknown> = {
    model: options.model,
    messages: messages.map((m) => {
      const msg: Record<string, unknown> = {
        role: m.role,
        content: m.content,
      };
      if (m.name) msg.name = m.name;
      if (m.toolCallId) msg.tool_call_id = m.toolCallId;
      return msg;
    }),
  };
  if (options.temperature !== undefined) body.temperature = options.temperature;
  if (options.maxTokens !== undefined) body.max_tokens = options.maxTokens;
  if (options.stopSequences) body.stop = options.stopSequences;
  if (options.presencePenalty !== undefined)
    body.presence_penalty = options.presencePenalty;
  if (options.frequencyPenalty !== undefined)
    body.frequency_penalty = options.frequencyPenalty;
  if (options.seed !== undefined) body.seed = options.seed;
  if (options.tools) body.tools = options.tools;
  if (options.toolChoice) body.tool_choice = options.toolChoice;
  if (options.responseFormat)
    body.response_format = { type: options.responseFormat };
  return body;
}

export class OpenAIDirectAdapter extends BaseProviderAdapter {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly organizationId?: string;

  constructor(options?: {
    apiKey?: string;
    baseUrl?: string;
    organizationId?: string;
  }) {
    super("openai");
    this.apiKey = options?.apiKey ?? process.env.OPENAI_API_KEY ?? "";
    this.baseUrl = options?.baseUrl ?? BASE_URL;
    this.organizationId =
      options?.organizationId ?? process.env.OPENAI_ORGANIZATION_ID;
  }

  private authHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.apiKey}`,
      "Content-Type": "application/json",
    };
    if (this.organizationId) {
      headers["OpenAI-Organization"] = this.organizationId;
    }
    return headers;
  }

  async chat(
    messages: ChatMessage[],
    options: ChatOptions,
    correlationId: CorrelationId,
  ): Promise<Result<ChatResponse>> {
    if (!this.apiKey) {
      return errMessage("OpenAI API key not configured");
    }
    const start = performance.now();

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), CHAT_TIMEOUT_MS);

      const body = buildChatBody(messages, options);
      const headers = this.authHeaders();

      console.debug("[OpenAI] chat request", {
        url: `${this.baseUrl}/chat/completions`,
        headers: sanitizeHeadersForLog(headers),
        model: options.model,
        correlationId: String(correlationId),
      });

      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      clearTimeout(timeout);
      const latencyMs = performance.now() - start;

      if (!response.ok) {
        const errorText = await response.text().catch(() => "Unknown error");
        return errMessage(
          `OpenAI chat failed: ${response.status} ${response.statusText} — ${errorText}`,
        );
      }

      const data = (await response.json()) as Record<string, unknown>;
      const { usage, cost } = parseUsage(data, options.model, "openai");
      const model = (data.model as string) ?? options.model;

      console.debug("[OpenAI] chat response", {
        model,
        tokens: usage.totalTokens,
        costInCents: cost.costInCents,
        latencyMs,
        correlationId: String(correlationId),
      });

      return ok({
        id: (data.id as string) ?? `oa-chat-${Date.now()}`,
        model,
        created: (data.created as number) ?? Math.floor(Date.now() / 1000),
        choices: mapChoices(
          data.choices as Array<Record<string, unknown>> | undefined,
        ),
        usage,
        cost,
      });
    } catch (error) {
      const latencyMs = performance.now() - start;
      const message = error instanceof Error ? error.message : String(error);
      console.error("[OpenAI] chat error", {
        message,
        latencyMs,
        correlationId: String(correlationId),
      });
      return err(error instanceof Error ? error : new Error(message));
    }
  }

  async generateEmbedding(
    texts: string[],
    options: EmbeddingOptions,
    correlationId: CorrelationId,
  ): Promise<Result<EmbeddingResult>> {
    if (!this.apiKey) {
      return errMessage("OpenAI API key not configured");
    }
    const start = performance.now();

    try {
      const controller = new AbortController();
      const timeout = setTimeout(
        () => controller.abort(),
        EMBEDDING_TIMEOUT_MS,
      );

      const body: Record<string, unknown> = {
        model: options.model,
        input: texts,
      };
      if (options.dimensions !== undefined)
        body.dimensions = options.dimensions;
      if (options.encodingFormat) body.encoding_format = options.encodingFormat;

      const headers = this.authHeaders();

      console.debug("[OpenAI] embedding request", {
        url: `${this.baseUrl}/embeddings`,
        headers: sanitizeHeadersForLog(headers),
        model: options.model,
        textCount: texts.length,
        correlationId: String(correlationId),
      });

      const response = await fetch(`${this.baseUrl}/embeddings`, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      clearTimeout(timeout);
      const latencyMs = performance.now() - start;

      if (!response.ok) {
        const errorText = await response.text().catch(() => "Unknown error");
        return errMessage(
          `OpenAI embedding failed: ${response.status} ${response.statusText} — ${errorText}`,
        );
      }

      const data = (await response.json()) as Record<string, unknown>;
      const { usage, cost } = parseUsage(data, options.model, "openai");

      const embeddingData = (data.data as Array<Record<string, unknown>>) ?? [];
      const embeddings = embeddingData.map(
        (item) => (item.embedding as number[]) ?? [],
      );

      console.debug("[OpenAI] embedding response", {
        model: options.model,
        embeddingsCount: embeddings.length,
        tokens: usage.totalTokens,
        latencyMs,
        correlationId: String(correlationId),
      });

      return ok({
        id: (data.id as string) ?? `oa-emb-${Date.now()}`,
        model: (data.model as string) ?? options.model,
        embeddings,
        usage,
        cost,
      });
    } catch (error) {
      const latencyMs = performance.now() - start;
      const message = error instanceof Error ? error.message : String(error);
      console.error("[OpenAI] embedding error", {
        message,
        latencyMs,
        correlationId: String(correlationId),
      });
      return err(error instanceof Error ? error : new Error(message));
    }
  }

  async transcribeAudio(
    audioData: Buffer | string,
    options: TranscriptionOptions,
    correlationId: CorrelationId,
  ): Promise<Result<TranscriptionResult>> {
    if (!this.apiKey) {
      return errMessage("OpenAI API key not configured");
    }
    const start = performance.now();

    try {
      const controller = new AbortController();
      const timeout = setTimeout(
        () => controller.abort(),
        TRANSCRIPTION_TIMEOUT_MS,
      );

      const formData = new FormData();
      formData.append("model", options.model);

      if (typeof audioData === "string" && audioData.startsWith("http")) {
        const downloadResponse = await fetch(audioData);
        if (!downloadResponse.ok) {
          return errMessage(
            `Failed to download audio from URL: ${downloadResponse.status}`,
          );
        }
        const blob = await downloadResponse.blob();
        formData.append("file", blob, "audio.webm");
      } else if (Buffer.isBuffer(audioData)) {
        const blob = new Blob([audioData], { type: "audio/webm" });
        formData.append("file", blob, "audio.webm");
      } else {
        formData.append("file", audioData);
      }

      if (options.language) formData.append("language", options.language);
      if (options.responseFormat)
        formData.append("response_format", options.responseFormat);
      if (options.temperature !== undefined)
        formData.append("temperature", String(options.temperature));

      const headers: Record<string, string> = {
        Authorization: `Bearer ${this.apiKey}`,
      };
      if (this.organizationId) {
        headers["OpenAI-Organization"] = this.organizationId;
      }

      console.debug("[OpenAI] transcription request", {
        url: `${this.baseUrl}/audio/transcriptions`,
        headers: sanitizeHeadersForLog(headers),
        model: options.model,
        correlationId: String(correlationId),
      });

      const response = await fetch(`${this.baseUrl}/audio/transcriptions`, {
        method: "POST",
        headers,
        body: formData,
        signal: controller.signal,
      });

      clearTimeout(timeout);
      const latencyMs = performance.now() - start;

      if (!response.ok) {
        const errorText = await response.text().catch(() => "Unknown error");
        return errMessage(
          `OpenAI transcription failed: ${response.status} ${response.statusText} — ${errorText}`,
        );
      }

      const data = (await response.json()) as Record<string, unknown>;
      const usage: TokenUsage = {
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0,
      };
      const pricing = getPricing(options.model);
      const cost = computeCost(
        options.model,
        "openai",
        usage,
        pricing.input,
        pricing.output,
      );

      const segmentsRaw =
        (data.segments as Array<Record<string, unknown>>) ?? [];

      console.debug("[OpenAI] transcription response", {
        language: data.language,
        duration: data.duration,
        latencyMs,
        correlationId: String(correlationId),
      });

      return ok({
        id: (data.id as string) ?? `oa-trans-${Date.now()}`,
        text: (data.text as string) ?? "",
        language: (data.language as string) ?? "unknown",
        durationSeconds: (data.duration as number) ?? 0,
        segments:
          segmentsRaw.length > 0
            ? segmentsRaw.map((seg, idx) => ({
                id: (seg.id as number) ?? idx,
                start: (seg.start as number) ?? 0,
                end: (seg.end as number) ?? 0,
                text: (seg.text as string) ?? "",
              }))
            : undefined,
        usage,
        cost,
      });
    } catch (error) {
      const latencyMs = performance.now() - start;
      const message = error instanceof Error ? error.message : String(error);
      console.error("[OpenAI] transcription error", {
        message,
        latencyMs,
        correlationId: String(correlationId),
      });
      return err(error instanceof Error ? error : new Error(message));
    }
  }

  async processMultimodal(
    messages: MultimodalMessage[],
    options: MultimodalOptions,
    correlationId: CorrelationId,
  ): Promise<Result<MultimodalResult>> {
    if (!this.apiKey) {
      return errMessage("OpenAI API key not configured");
    }
    const start = performance.now();

    try {
      const controller = new AbortController();
      const timeout = setTimeout(
        () => controller.abort(),
        MULTIMODAL_TIMEOUT_MS,
      );

      const body: Record<string, unknown> = {
        model: options.model,
        messages: messages.map((m) => ({
          role: m.role,
          content: m.content,
        })),
      };
      if (options.temperature !== undefined)
        body.temperature = options.temperature;
      if (options.maxTokens !== undefined) body.max_tokens = options.maxTokens;

      const headers = this.authHeaders();

      console.debug("[OpenAI] multimodal request", {
        url: `${this.baseUrl}/chat/completions`,
        headers: sanitizeHeadersForLog(headers),
        model: options.model,
        correlationId: String(correlationId),
      });

      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      clearTimeout(timeout);
      const latencyMs = performance.now() - start;

      if (!response.ok) {
        const errorText = await response.text().catch(() => "Unknown error");
        return errMessage(
          `OpenAI multimodal failed: ${response.status} ${response.statusText} — ${errorText}`,
        );
      }

      const data = (await response.json()) as Record<string, unknown>;
      const { usage, cost } = parseUsage(data, options.model, "openai");
      const model = (data.model as string) ?? options.model;

      const choices = data.choices as Array<Record<string, unknown>> | undefined;
      const firstChoice = choices?.[0];
      const message = firstChoice?.message as Record<string, string> | undefined;
      const content = message?.content ?? "";

      console.debug("[OpenAI] multimodal response", {
        model,
        tokens: usage.totalTokens,
        costInCents: cost.costInCents,
        latencyMs,
        correlationId: String(correlationId),
      });

      return ok({
        id: (data.id as string) ?? `oa-mm-${Date.now()}`,
        model,
        content,
        usage,
        cost,
      });
    } catch (error) {
      const latencyMs = performance.now() - start;
      const message = error instanceof Error ? error.message : String(error);
      console.error("[OpenAI] multimodal error", {
        message,
        latencyMs,
        correlationId: String(correlationId),
      });
      return err(error instanceof Error ? error : new Error(message));
    }
  }

  async selectModel(
    criteria: ModelSelectionCriteria,
  ): Promise<Result<{ readonly model: string; readonly provider: string }>> {
    if (!this.apiKey) {
      return errMessage("OpenAI API key not configured");
    }

    if (criteria.preferredModel && CHAT_MODELS.has(criteria.preferredModel)) {
      return ok({ model: criteria.preferredModel, provider: "openai" });
    }

    const operationModels = ((): ReadonlySet<string> => {
      switch (criteria.operation) {
        case "embedding":
          return EMBEDDING_MODELS;
        case "transcription":
          return TRANSCRIPTION_MODELS;
        case "multimodal":
          return VISION_MODELS;
        default:
          return CHAT_MODELS;
      }
    })();

    const sortedModels = [...operationModels]
      .map((model) => ({
        model,
        pricing: getPricing(model),
      }))
      .filter((m) => {
        if (criteria.maxBudgetInCents === undefined) return true;
        return (
          m.pricing.input * 100 <= (criteria.maxBudgetInCents as number) &&
          m.pricing.output * 100 <= (criteria.maxBudgetInCents as number)
        );
      })
      .sort((a, b) => {
        const aCost = a.pricing.input + a.pricing.output;
        const bCost = b.pricing.input + b.pricing.output;
        return aCost - bCost;
      });

    const selected = sortedModels[0];
    if (!selected) {
      return errMessage(
        `No suitable OpenAI model found for operation "${criteria.operation}"`,
      );
    }

    return ok({ model: selected.model, provider: "openai" });
  }
}
