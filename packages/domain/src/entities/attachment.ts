import type { DataClassification } from "../value-objects/data-classification.js";

/**
 * Estados de procesamiento de un adjunto.
 */
export type AttachmentStatus =
  | "uploading"
  | "processing"
  | "ready"
  | "error"
  | "rejected";

/**
 * Entidad: Adjunto.
 * Representa un archivo subido a una conversación: imágenes,
 * documentos, audio, etc.
 */
export interface Attachment {
  readonly id: string;

  /** Mensaje al que pertenece */
  readonly messageId: string;

  /** Nombre original del archivo */
  readonly fileName: string;

  /** Tipo MIME (ej: "image/png", "application/pdf") */
  readonly mimeType: string;

  /** Tamaño en bytes */
  readonly size: number;

  /** Clave en el storage de objetos (S3/MinIO/Supabase Storage) */
  readonly storageKey: string;

  /** Hash SHA-256 del contenido para verificación de integridad */
  readonly hash: string;

  /** Clasificación de datos asignada */
  readonly classification: DataClassification;

  /** Estado de procesamiento */
  readonly status: AttachmentStatus;

  /** URL firmada temporal para descarga (efímera) */
  readonly signedUrl?: string;

  /** Timestamp de creación */
  readonly createdAt: string;
}
