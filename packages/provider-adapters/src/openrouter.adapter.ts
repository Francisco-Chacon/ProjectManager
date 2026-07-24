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

const BASE_URL = "https://openrouter.ai/api/v1";
const DEFAULT_INPUT_PRICE = 2.5;
const DEFAULT_OUTPUT_PRICE = 10.0;
const CHAT_TIMEOUT_MS = 60_000;
const EMBEDDING_TIMEOUT_MS = 120_000;
const TRANSCRIPTION_TIMEOUT_MS = 120_000;
const MULTIMODAL_TIMEOUT_MS = 60_000;

const MODEL_PRICING: Record<string, PricingTier> = {
  "openai/gpt-4o": { input: 2.5, output: 10.0 },
  "openai/gpt-4o-mini": { input: 0.15, output: 0.6 },
  "openai/gpt-4-turbo": { input: 5.0, output: 15.0 },
  "openai/gpt-3.5-turbo": { input: 0.5, output: 1.5 },
  "anthropic/claude-3.5-sonnet": { input: 3.0, output: 15.0 },
  "anthropic/claude-3-opus": { input: 15.0, output: 75.0 },
  "anthropic/claude-3-haiku": { input: 0.25, output: 1.25 },
  "google/gemini-2.0-flash": { input: 0.1, output: 0.4 },
  "google/gemini-2.0-flash-lite": { input: 0.075, output: 0.3 },
  "google/gemini-2.5-pro": { input: 1.25, output: 10.0 },
  "meta-llama/llama-3.1-405b-instruct": { input: 1.8, output: 1.8 },
  "meta-llama/llama-3.3-70b-instruct": { input: 0.35, output: 0.4 },
  "meta-llama/llama-3.1-8b-instruct": { input: 0.06, output: 0.06 },
  "mistralai/mistral-large": { input: 2.0, output: 6.0 },
  "mistralai/mistral-small": { input: 0.1, output: 0.3 },
  "deepseek/deepseek-chat": { input: 0.27, output: 1.1 },
  "deepseek/deepseek-r1": { input: 0.55, output: 2.19 },
  "openai/whisper-1": { input: 0.006, output: 0.0 },
};

const AVAILABLE_MODELS: ReadonlySet<string> = new Set([
  "openai/gpt-4o",
  "openai/gpt-4o-mini",
  "openai/gpt-4-turbo",
  "openai/gpt-3.5-turbo",
  "anthropic/claude-3.5-sonnet",
  "anthropic/claude-3-opus",
  "anthropic/claude-3-haiku",
  "google/gemini-2.0-flash",
  "google/gemini-2.5-pro",
  "meta-llama/llama-3.3-70b-instruct",
  "meta-llama/llama-3.1-8b-instruct",
  "mistralai/mistral-large",
  "mistralai/mistral-small",
  "deepseek/deepseek-chat",
  "openai/whisper-1",
]);

const EMBEDDING_MODELS: ReadonlySet<string> = new Set([
  "openai/text-embedding-3-small",
  "openai/text-embedding-3-large",
]);

const TRANSCRIPTION_MODELS: ReadonlySet<string> = new Set([
  "openai/whisper-1",
]);

const VISION_MODELS: ReadonlySet<string> = new Set([
  "openai/gpt-4o",
  "openai/gpt-4o-mini",
  "anthropic/claude-3.5-sonnet",
  "anthropic/claude-3-opus",
  "anthropic/claude-3-haiku",
  "google/gemini-2.0-flash",
  "google/gemini-2.5-pro",
]);

function getPricing(modelId: string): PricingTier {
  return MODEL_PRICING[modelId] ?? {
    input: DEFAULT_INPUT_PRICE,
    output: DEFAULT_OUTPUT_PRICE,
  };
}

function parseResultData(
  data: Record<string, unknown>,
  modelId: string,
): {
  usage: TokenUsage;
  cost: ReturnType<typeof computeCost>;
} {
  const usageData = (data.usage as Record<string, number>) ?? {};
  const usage: TokenUsage = {
    promptTokens: usageData.prompt_tokens ?? 0,
    completionTokens: usageData.completion_tokens ?? 0,
    totalTokens: usageData.total_tokens ?? 0,
  };
  const pricing = getPricing(modelId);
  const cost = computeCost(
    modelId,
    "openrouter",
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

export class OpenRouterAdapter extends BaseProviderAdapter {
  private readonly apiKey: string;
  private readonly baseUrl: string;

  constructor(options?: { apiKey?: string; baseUrl?: string }) {
    super("openrouter");
    this.apiKey = options?.apiKey ?? process.env.OPENROUTER_API_KEY ?? "";
    this.baseUrl = options?.baseUrl ?? BASE_URL;
  }

  async chat(
    messages: ChatMessage[],
    options: ChatOptions,
    correlationId: CorrelationId,
  ): Promise<Result<ChatResponse>> {
    if (!this.apiKey) {
      return errMessage("OpenRouter API key not configured");
    }
    const start = performance.now();

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), CHAT_TIMEOUT_MS);

      const body = buildChatBody(messages, options);
      const headers: Record<string, string> = {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      };

      console.debug("[OpenRouter] chat request", {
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
          `OpenRouter chat failed: ${response.status} ${response.statusText} — ${errorText}`,
        );
      }

      const data = (await response.json()) as Record<string, unknown>;
      const { usage, cost } = parseResultData(data, options.model);
      const model = (data.model as string) ?? options.model;

      const chatResponse: ChatResponse = {
        id: (data.id as string) ?? `or-chat-${Date.now()}`,
        model,
        created: (data.created as number) ?? Math.floor(Date.now() / 1000),
        choices: mapChoices(
          data.choices as Array<Record<string, unknown>> | undefined,
        ),
        usage,
        cost,
      };

      console.debug("[OpenRouter] chat response", {
        model,
        tokens: usage.totalTokens,
        costInCents: cost.costInCents,
        latencyMs,
        correlationId: String(correlationId),
      });

      return ok(chatResponse);
    } catch (error) {
      const latencyMs = performance.now() - start;
      const message = error instanceof Error ? error.message : String(error);
      console.error("[OpenRouter] chat error", {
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
      return errMessage("OpenRouter API key not configured");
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

      const headers: Record<string, string> = {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      };

      console.debug("[OpenRouter] embedding request", {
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
          `OpenRouter embedding failed: ${response.status} ${response.statusText} — ${errorText}`,
        );
      }

      const data = (await response.json()) as Record<string, unknown>;
      const { usage, cost } = parseResultData(data, options.model);

      const embeddingData = (data.data as Array<Record<string, unknown>>) ?? [];
      const embeddings = embeddingData.map(
        (item) => (item.embedding as number[]) ?? [],
      );

      console.debug("[OpenRouter] embedding response", {
        model: options.model,
        embeddingsCount: embeddings.length,
        tokens: usage.totalTokens,
        latencyMs,
        correlationId: String(correlationId),
      });

      return ok({
        id: (data.id as string) ?? `or-emb-${Date.now()}`,
        model: (data.model as string) ?? options.model,
        embeddings,
        usage,
        cost,
      });
    } catch (error) {
      const latencyMs = performance.now() - start;
      const message = error instanceof Error ? error.message : String(error);
      console.error("[OpenRouter] embedding error", {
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
      return errMessage("OpenRouter API key not configured");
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

      console.debug("[OpenRouter] transcription request", {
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
          `OpenRouter transcription failed: ${response.status} ${response.statusText} — ${errorText}`,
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
        "openrouter",
        usage,
        pricing.input,
        pricing.output,
      );

      const segmentsRaw =
        (data.segments as Array<Record<string, unknown>>) ?? [];

      console.debug("[OpenRouter] transcription response", {
        language: data.language,
        duration: data.duration,
        latencyMs,
        correlationId: String(correlationId),
      });

      return ok({
        id: (data.id as string) ?? `or-trans-${Date.now()}`,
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
      console.error("[OpenRouter] transcription error", {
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
      return errMessage("OpenRouter API key not configured");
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
      if (options.temperature !== undefined) body.temperature = options.temperature;
      if (options.maxTokens !== undefined) body.max_tokens = options.maxTokens;

      const headers: Record<string, string> = {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      };

      console.debug("[OpenRouter] multimodal request", {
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
          `OpenRouter multimodal failed: ${response.status} ${response.statusText} — ${errorText}`,
        );
      }

      const data = (await response.json()) as Record<string, unknown>;
      const { usage, cost } = parseResultData(data, options.model);
      const model = (data.model as string) ?? options.model;

      const choices = data.choices as Array<Record<string, unknown>> | undefined;
      const firstChoice = choices?.[0];
      const message = firstChoice?.message as Record<string, string> | undefined;
      const content = message?.content ?? "";

      console.debug("[OpenRouter] multimodal response", {
        model,
        tokens: usage.totalTokens,
        costInCents: cost.costInCents,
        latencyMs,
        correlationId: String(correlationId),
      });

      return ok({
        id: (data.id as string) ?? `or-mm-${Date.now()}`,
        model,
        content,
        usage,
        cost,
      });
    } catch (error) {
      const latencyMs = performance.now() - start;
      const message = error instanceof Error ? error.message : String(error);
      console.error("[OpenRouter] multimodal error", {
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
      return errMessage("OpenRouter API key not configured");
    }

    if (criteria.preferredModel && AVAILABLE_MODELS.has(criteria.preferredModel)) {
      return ok({ model: criteria.preferredModel, provider: "openrouter" });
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
          return AVAILABLE_MODELS;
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
        `No suitable OpenRouter model found for operation "${criteria.operation}"`,
      );
    }

    return ok({ model: selected.model, provider: "openrouter" });
  }
}
