// ---------------------------------------------------------------------------
// InverAI — ModelProviderPort
// Abstraction for AI model providers (chat, embeddings, transcription, multimodal).
// ---------------------------------------------------------------------------

import type { CorrelationId, CostRecord, FallbackPolicy, Result } from "./common.types";

// ---- Chat ----

/** Rol de un mensaje en una conversación */
export type ChatRole = "system" | "user" | "assistant" | "tool";

/** Mensaje de chat estructurado */
export interface ChatMessage {
  readonly role: ChatRole;
  readonly content: string;
  /** Nombre del autor opcional (útil en multi-agente) */
  readonly name?: string;
  /** ID de la llamada a herramienta si el rol es `tool` */
  readonly toolCallId?: string;
}

/** Configuración de generación para el modelo */
export interface ChatOptions {
  /** Modelo a utilizar (ID del proveedor, ej. "openai/gpt-4o") */
  readonly model: string;
  /** Temperatura de sampling (0-2) */
  readonly temperature?: number;
  /** Máximo de tokens en la respuesta */
  readonly maxTokens?: number;
  /** Secuencias que detienen la generación */
  readonly stopSequences?: string[];
  /** Penalización de presencia de tokens */
  readonly presencePenalty?: number;
  /** Penalización de frecuencia de tokens */
  readonly frequencyPenalty?: number;
  /** Semilla para reproducibilidad */
  readonly seed?: number;
  /** Herramientas disponibles para function calling */
  readonly tools?: ModelTool[];
  /** Política de selección de herramienta */
  readonly toolChoice?: "auto" | "none" | "required" | { readonly type: "function"; readonly function: { readonly name: string } };
  /** Respuesta en formato JSON estructurado */
  readonly responseFormat?: "text" | "json_object";
}

/** Herramienta expuesta al modelo para function calling */
export interface ModelTool {
  readonly type: "function";
  readonly function: {
    readonly name: string;
    readonly description: string;
    readonly parameters: Record<string, unknown>;
  };
}

/** Llamada a herramienta generada por el modelo */
export interface ToolCall {
  readonly id: string;
  readonly type: "function";
  readonly function: {
    readonly name: string;
    readonly arguments: string;
  };
}

/** Elección individual dentro de la respuesta del chat */
export interface ChatChoice {
  readonly index: number;
  readonly message: ChatMessage;
  readonly finishReason: "stop" | "length" | "tool_calls" | "content_filter" | null;
  readonly toolCalls?: ToolCall[];
}

/** Uso de tokens en una respuesta */
export interface TokenUsage {
  readonly promptTokens: number;
  readonly completionTokens: number;
  readonly totalTokens: number;
}

/** Respuesta completa del modelo de chat */
export interface ChatResponse {
  readonly id: string;
  readonly model: string;
  readonly created: number;
  readonly choices: ChatChoice[];
  readonly usage: TokenUsage;
  readonly cost: CostRecord;
}

// ---- Embeddings ----

/** Opciones para generación de embeddings */
export interface EmbeddingOptions {
  readonly model: string;
  /** Dimensiones del vector de embedding (si el modelo lo soporta) */
  readonly dimensions?: number;
  /** Formato de encoding */
  readonly encodingFormat?: "float" | "base64";
}

/** Resultado de generación de embeddings */
export interface EmbeddingResult {
  readonly id: string;
  readonly model: string;
  readonly embeddings: number[][];
  readonly usage: TokenUsage;
  readonly cost: CostRecord;
}

// ---- Transcription ----

/** Opciones para transcripción de audio */
export interface TranscriptionOptions {
  readonly model: string;
  /** Idioma sugerido en formato ISO-639-1 */
  readonly language?: string;
  /** Formato de respuesta */
  readonly responseFormat?: "json" | "text" | "srt" | "vtt";
  /** Temperatura de sampling */
  readonly temperature?: number;
}

/** Resultado de transcripción de audio */
export interface TranscriptionResult {
  readonly id: string;
  readonly text: string;
  readonly language: string;
  readonly durationSeconds: number;
  readonly segments?: TranscriptionSegment[];
  readonly usage: TokenUsage;
  readonly cost: CostRecord;
}

/** Segmento de transcripción con timestamps */
export interface TranscriptionSegment {
  readonly id: number;
  readonly start: number;
  readonly end: number;
  readonly text: string;
}

// ---- Multimodal ----

/** Parte de contenido multimodal (texto o imagen) */
export type MultimodalPart =
  | { readonly type: "text"; readonly text: string }
  | { readonly type: "image_url"; readonly image_url: { readonly url: string; readonly detail?: "low" | "high" | "auto" } };

/** Mensaje multimodal */
export interface MultimodalMessage {
  readonly role: "user" | "system" | "assistant";
  readonly content: MultimodalPart[];
}

/** Opciones para procesamiento multimodal */
export interface MultimodalOptions {
  readonly model: string;
  readonly maxTokens?: number;
  readonly temperature?: number;
}

/** Resultado de procesamiento multimodal */
export interface MultimodalResult {
  readonly id: string;
  readonly model: string;
  readonly content: string;
  readonly usage: TokenUsage;
  readonly cost: CostRecord;
}

// ---- Model selection ----

/**
 * Criterios para selección dinámica de modelo por el adaptador.
 * El adaptador resuelve el modelo concreto según estos criterios.
 */
export interface ModelSelectionCriteria {
  /** Tipo de operación requerida */
  readonly operation: "chat" | "embedding" | "transcription" | "multimodal";
  /** Modelo preferido (el adaptador puede hacer fallback) */
  readonly preferredModel?: string;
  /** Proveedor preferido */
  readonly preferredProvider?: string;
  /** Clasificación máxima de datos que el modelo puede procesar */
  readonly maxDataClassification: import("./common.types").DataClassification;
  /** Presupuesto máximo en centavos de USD */
  readonly maxBudgetInCents?: import("./common.types").CostInCents;
  /** Latencia máxima aceptable en ms */
  readonly maxLatencyMs?: number;
  /** Política de fallback */
  readonly fallbackPolicy: FallbackPolicy;
}

// ---- Port ----

/**
 * Puerto de abstracción para proveedores de modelos de IA.
 *
 * Permite cambiar entre OpenRouter, proveedores directos, modelos locales,
 * sin modificar la lógica de negocio.
 *
 * Cada llamada debe registrar: proveedor, modelo, variante, tokens,
 * costo, latencia, errores, reintentos y fallback utilizado.
 */
export interface ModelProviderPort {
  /**
   * Envía una conversación al modelo de chat y recibe la respuesta.
   *
   * @param messages - Historial de mensajes de la conversación.
   * @param options - Configuración del modelo y generación.
   * @param correlationId - ID de correlación para trazabilidad.
   * @returns Respuesta del modelo con choices y metadatos de costo.
   */
  chat(
    messages: ChatMessage[],
    options: ChatOptions,
    correlationId: CorrelationId,
  ): Promise<Result<ChatResponse>>;

  /**
   * Genera embeddings para una lista de textos.
   *
   * @param texts - Textos a embeber (máximo depende del modelo).
   * @param options - Configuración del modelo de embedding.
   * @param correlationId - ID de correlación para trazabilidad.
   * @returns Vectores de embedding y metadatos de costo.
   */
  generateEmbedding(
    texts: string[],
    options: EmbeddingOptions,
    correlationId: CorrelationId,
  ): Promise<Result<EmbeddingResult>>;

  /**
   * Transcribe un archivo de audio a texto.
   *
   * @param audioData - Buffer o URL del archivo de audio.
   * @param options - Configuración de transcripción.
   * @param correlationId - ID de correlación para trazabilidad.
   * @returns Texto transcrito con segmentos y metadatos de costo.
   */
  transcribeAudio(
    audioData: Buffer | string,
    options: TranscriptionOptions,
    correlationId: CorrelationId,
  ): Promise<Result<TranscriptionResult>>;

  /**
   * Procesa contenido multimodal (imágenes + texto).
   *
   * @param messages - Mensajes con partes de texto e imagen.
   * @param options - Configuración del modelo multimodal.
   * @param correlationId - ID de correlación para trazabilidad.
   * @returns Respuesta textual y metadatos de costo.
   */
  processMultimodal(
    messages: MultimodalMessage[],
    options: MultimodalOptions,
    correlationId: CorrelationId,
  ): Promise<Result<MultimodalResult>>;

  /**
   * Resuelve qué modelo concreto utilizar según criterios de selección.
   * Útil para que la capa de negocio pueda decidir antes de invocar.
   *
   * @param criteria - Criterios de selección (presupuesto, latencia, clasificación).
   * @returns ID del modelo y proveedor resueltos.
   */
  selectModel(
    criteria: ModelSelectionCriteria,
  ): Promise<Result<{ readonly model: string; readonly provider: string }>>;
}
