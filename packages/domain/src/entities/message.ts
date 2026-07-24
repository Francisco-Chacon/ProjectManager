import type { Attachment } from "./attachment.js";

/**
 * Rol del autor del mensaje dentro de la conversación.
 */
export type MessageRole = "user" | "assistant" | "system";

/**
 * Metadatos extensibles de un mensaje.
 * Puede incluir tokens usados, modelo, latency, referencias, etc.
 */
export interface MessageMetadata {
  /** ID del modelo que generó la respuesta (solo para assistant) */
  readonly modelId?: string;

  /** Tokens consumidos en esta respuesta */
  readonly promptTokens?: number;
  readonly completionTokens?: number;

  /** Latencia de la respuesta en ms */
  readonly latencyMs?: number;

  /** Referencias a documentos o memoria usados */
  readonly citations?: string[];

  /** Campos adicionales extensibles */
  readonly [key: string]: unknown;
}

/**
 * Entidad: Mensaje.
 * Unidad atómica dentro de una conversación.
 */
export interface Message {
  readonly id: string;

  /** Conversación a la que pertenece */
  readonly conversationId: string;

  /** Rol del emisor */
  readonly role: MessageRole;

  /** Contenido textual del mensaje */
  readonly content: string;

  /** Adjuntos asociados (imágenes, documentos, audio) */
  readonly attachments: Attachment[];

  /** Metadatos del mensaje (tokens, modelo, etc.) */
  readonly metadata: MessageMetadata;

  /** Timestamp del mensaje */
  readonly timestamp: string;
}
