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
  ModelProviderPort,
  TranscriptionOptions,
  TranscriptionResult,
  Result,
} from "@inverai/contracts";
import { errMessage } from "./utils";

export abstract class BaseProviderAdapter implements ModelProviderPort {
  readonly providerName: string;

  constructor(providerName: string) {
    this.providerName = providerName;
  }

  abstract chat(
    messages: ChatMessage[],
    options: ChatOptions,
    correlationId: CorrelationId,
  ): Promise<Result<ChatResponse>>;

  abstract generateEmbedding(
    texts: string[],
    options: EmbeddingOptions,
    correlationId: CorrelationId,
  ): Promise<Result<EmbeddingResult>>;

  abstract transcribeAudio(
    audioData: Buffer | string,
    options: TranscriptionOptions,
    correlationId: CorrelationId,
  ): Promise<Result<TranscriptionResult>>;

  abstract processMultimodal(
    messages: MultimodalMessage[],
    options: MultimodalOptions,
    correlationId: CorrelationId,
  ): Promise<Result<MultimodalResult>>;

  abstract selectModel(
    criteria: ModelSelectionCriteria,
  ): Promise<Result<{ readonly model: string; readonly provider: string }>>;

  /**
   * @deprecated Use `errMessage()` from utils instead.
   * Provided as a convenience fallback for methods that aren't implemented.
   * Concrete adapters should never need this.
   */
  protected notImplemented<T>(methodName: string): Promise<Result<T>> {
    return Promise.resolve(errMessage(`Not implemented: ${methodName}`));
  }
}
