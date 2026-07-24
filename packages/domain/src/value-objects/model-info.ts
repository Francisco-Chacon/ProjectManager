/**
 * Capacidad o funcionalidad que un modelo de IA puede realizar.
 */
export type ModelCapability =
  | "text-generation"
  | "chat"
  | "code-generation"
  | "code-completion"
  | "embeddings"
  | "image-generation"
  | "image-analysis"
  | "audio-transcription"
  | "audio-generation"
  | "video-analysis"
  | "function-calling"
  | "tool-use"
  | "json-mode"
  | "streaming";

/**
 * Información identificativa y capacidades de un modelo de IA.
 * No contiene claves ni configuraciones sensibles.
 */
export interface ModelInfo {
  /** Identificador del proveedor (ej: "openrouter", "openai", "anthropic") */
  readonly providerId: string;

  /** Nombre completo del modelo (ej: "anthropic/claude-sonnet-4") */
  readonly modelName: string;

  /** Slug corto usado internamente para selección */
  readonly modelSlug: string;

  /** Versión del modelo o snapshot date */
  readonly version: string;

  /** Capacidades que este modelo soporta */
  readonly capabilities: ModelCapability[];

  /** Ventana de contexto máxima en tokens */
  readonly contextWindow: number;

  /** Tokens máximos de salida por solicitud */
  readonly maxOutputTokens: number;

  /** Si el modelo soporta entrada multimodal (imágenes, audio) */
  readonly supportsMultimodal: boolean;

  /** Precio por millón de tokens de entrada (USD) */
  readonly inputPricePerMillion: number;

  /** Precio por millón de tokens de salida (USD) */
  readonly outputPricePerMillion: number;
}

/**
 * Verifica si un modelo soporta una capacidad específica.
 */
export function modelHasCapability(
  model: ModelInfo,
  capability: ModelCapability,
): boolean {
  return model.capabilities.includes(capability);
}
