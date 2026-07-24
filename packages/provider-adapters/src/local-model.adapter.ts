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
  ChatRole,
  CostInCents,
  CostRecord,
} from "@inverai/contracts";
import { BaseProviderAdapter } from "./base-provider.adapter";
import {
  ok,
  err,
  errMessage,
} from "./utils";

const BASE_URL = "http://localhost:11434";
const CHAT_TIMEOUT_MS = 120_000;
const EMBEDDING_TIMEOUT_MS = 120_000;
const MULTIMODAL_TIMEOUT_MS = 120_000;

const SUPPORTED_MODELS: ReadonlySet<string> = new Set([
  "llama3.2",
  "llama3.2-vision",
  "llama3.1",
  "llama3",
  "mistral",
  "mixtral",
  "gemma2",
  "phi3",
  "nomic-embed-text",
  "mxbai-embed-large",
  "all-minilm",
]);

const EMBEDDING_MODELS: ReadonlySet<string> = new Set([
  "nomic-embed-text",
  "mxbai-embed-large",
  "all-minilm",
]);

const VISION_MODELS: ReadonlySet<string> = new Set(["llama3.2-vision"]);

function zeroCost(modelId: string): CostRecord {
  return {
    modelId,
    providerId: "local",
    promptTokens: 0,
    completionTokens: 0,
    totalTokens: 0,
    costInCents: 0 as CostInCents,
  };
}

function zeroUsage(): TokenUsage {
  return {
    promptTokens: 0,
    completionTokens: 0,
    totalTokens: 0,
  };
}

export class LocalModelAdapter extends BaseProviderAdapter {
  private readonly baseUrl: string;

  constructor(options?: { baseUrl?: string }) {
    super("local");
    this.baseUrl = options?.baseUrl ?? process.env.OLLAMA_BASE_URL ?? BASE_URL;
  }

  private async healthCheck(): Promise<Result<void>> {
    try {
      const response = await fetch(`${this.baseUrl}/api/tags`, {
        signal: AbortSignal.timeout(5_000),
      });
      if (!response.ok) {
        return errMessage(
          `Ollama health check failed: ${response.status} ${response.statusText}`,
        );
      }
      return ok(undefined);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return err(new Error(`Ollama is not reachable at ${this.baseUrl}: ${message}`));
    }
  }

  async chat(
    messages: ChatMessage[],
    options: ChatOptions,
    correlationId: CorrelationId,
  ): Promise<Result<ChatResponse>> {
    const health = await this.healthCheck();
    if (!health.ok) return health;

    const start = performance.now();

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), CHAT_TIMEOUT_MS);

      const body: Record<string, unknown> = {
        model: options.model,
        messages: messages.map((m) => ({
          role: m.role,
          content: m.content,
        })),
        stream: false,
      };
      if (options.temperature !== undefined)
        body.options = { temperature: options.temperature };
      if (options.maxTokens !== undefined) {
        body.options = {
          ...((body.options as Record<string, unknown>) ?? {}),
          num_predict: options.maxTokens,
        };
      }
      if (options.seed !== undefined) {
        body.options = {
          ...((body.options as Record<string, unknown>) ?? {}),
          seed: options.seed,
        };
      }

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };

      console.debug("[Ollama] chat request", {
        url: `${this.baseUrl}/api/chat`,
        model: options.model,
        messageCount: messages.length,
        correlationId: String(correlationId),
      });

      const response = await fetch(`${this.baseUrl}/api/chat`, {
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
          `Ollama chat failed: ${response.status} ${response.statusText} — ${errorText}`,
        );
      }

      const data = (await response.json()) as Record<string, unknown>;
      const messageContent = (data.message as Record<string, string>)?.content ?? "";
      const model = (data.model as string) ?? options.model;

      console.debug("[Ollama] chat response", {
        model,
        latencyMs,
        correlationId: String(correlationId),
      });

      return ok({
        id: `local-chat-${Date.now()}`,
        model,
        created: Math.floor(Date.now() / 1000),
        choices: [
          {
            index: 0,
            message: { role: "assistant" as ChatRole, content: messageContent },
            finishReason: "stop",
          },
        ],
        usage: zeroUsage(),
        cost: zeroCost(model),
      });
    } catch (error) {
      const latencyMs = performance.now() - start;
      const message = error instanceof Error ? error.message : String(error);
      console.error("[Ollama] chat error", {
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
    const health = await this.healthCheck();
    if (!health.ok) return health;

    const start = performance.now();

    try {
      const controller = new AbortController();
      const timeout = setTimeout(
        () => controller.abort(),
        EMBEDDING_TIMEOUT_MS,
      );

      const embeddings: number[][] = [];

      for (const text of texts) {
        const body: Record<string, unknown> = {
          model: options.model,
          prompt: text,
        };

        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };

        const response = await fetch(`${this.baseUrl}/api/embeddings`, {
          method: "POST",
          headers,
          body: JSON.stringify(body),
          signal: controller.signal,
        });

        if (!response.ok) {
          const errorText = await response.text().catch(() => "Unknown error");
          return errMessage(
            `Ollama embedding failed: ${response.status} ${response.statusText} — ${errorText}`,
          );
        }

        const data = (await response.json()) as Record<string, unknown>;
        const embedding = (data.embedding as number[]) ?? [];
        embeddings.push(embedding);
      }

      clearTimeout(timeout);
      const latencyMs = performance.now() - start;

      console.debug("[Ollama] embedding response", {
        model: options.model,
        embeddingsCount: embeddings.length,
        latencyMs,
        correlationId: String(correlationId),
      });

      return ok({
        id: `local-emb-${Date.now()}`,
        model: options.model,
        embeddings,
        usage: zeroUsage(),
        cost: zeroCost(options.model),
      });
    } catch (error) {
      const latencyMs = performance.now() - start;
      const message = error instanceof Error ? error.message : String(error);
      console.error("[Ollama] embedding error", {
        message,
        latencyMs,
        correlationId: String(correlationId),
      });
      return err(error instanceof Error ? error : new Error(message));
    }
  }

  async transcribeAudio(
    _audioData: Buffer | string,
    _options: TranscriptionOptions,
    _correlationId: CorrelationId,
  ): Promise<Result<TranscriptionResult>> {
    return errMessage(
      "Audio transcription is not supported by local models (Ollama). Use a cloud provider.",
    );
  }

  async processMultimodal(
    messages: MultimodalMessage[],
    options: MultimodalOptions,
    correlationId: CorrelationId,
  ): Promise<Result<MultimodalResult>> {
    const health = await this.healthCheck();
    if (!health.ok) return health;

    const start = performance.now();

    try {
      const controller = new AbortController();
      const timeout = setTimeout(
        () => controller.abort(),
        MULTIMODAL_TIMEOUT_MS,
      );

      const images: string[] = [];
      const textParts: string[] = [];

      for (const msg of messages) {
        for (const part of msg.content) {
          if (part.type === "text") {
            textParts.push(part.text);
          } else if (part.type === "image_url") {
            const url = part.image_url.url;
            if (url.startsWith("data:")) {
              const base64 = url.includes("base64,")
                ? url.split("base64,")[1] ?? url
                : url;
              images.push(base64);
            } else {
              const imageResponse = await fetch(url);
              if (!imageResponse.ok) {
                return errMessage(
                  `Failed to download image: ${imageResponse.status}`,
                );
              }
              const arrayBuffer = await imageResponse.arrayBuffer();
              const base64 = Buffer.from(arrayBuffer).toString("base64");
              images.push(base64);
            }
          }
        }
      }

      const body: Record<string, unknown> = {
        model: options.model,
        messages: [
          {
            role: "user",
            content: textParts.join("\n"),
            images: images.map((b64) => b64),
          },
        ],
        stream: false,
      };
      if (options.temperature !== undefined)
        body.options = { temperature: options.temperature };

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };

      console.debug("[Ollama] multimodal request", {
        url: `${this.baseUrl}/api/chat`,
        model: options.model,
        imageCount: images.length,
        correlationId: String(correlationId),
      });

      const response = await fetch(`${this.baseUrl}/api/chat`, {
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
          `Ollama multimodal failed: ${response.status} ${response.statusText} — ${errorText}`,
        );
      }

      const data = (await response.json()) as Record<string, unknown>;
      const messageContent = (data.message as Record<string, string>)?.content ?? "";
      const model = (data.model as string) ?? options.model;

      console.debug("[Ollama] multimodal response", {
        model,
        latencyMs,
        correlationId: String(correlationId),
      });

      return ok({
        id: `local-mm-${Date.now()}`,
        model,
        content: messageContent,
        usage: zeroUsage(),
        cost: zeroCost(model),
      });
    } catch (error) {
      const latencyMs = performance.now() - start;
      const message = error instanceof Error ? error.message : String(error);
      console.error("[Ollama] multimodal error", {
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
    if (criteria.preferredModel) {
      const normalizedModel = criteria.preferredModel.includes("/")
        ? criteria.preferredModel.split("/").pop() ?? criteria.preferredModel
        : criteria.preferredModel;

      if (SUPPORTED_MODELS.has(normalizedModel)) {
        return ok({ model: normalizedModel, provider: "local" });
      }
    }

    const operationModels = ((): ReadonlySet<string> => {
      switch (criteria.operation) {
        case "embedding":
          return EMBEDDING_MODELS;
        case "multimodal":
          return VISION_MODELS;
        default:
          return SUPPORTED_MODELS;
      }
    })();

    const selected = [...operationModels][0];
    if (!selected) {
      return errMessage(
        `No suitable local model found for operation "${criteria.operation}"`,
      );
    }

    return ok({ model: selected, provider: "local" });
  }
}
