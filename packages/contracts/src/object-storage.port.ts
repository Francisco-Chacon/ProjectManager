// ---------------------------------------------------------------------------
// InverAI — ObjectStoragePort
// Abstraction for file/object storage (MinIO, Supabase Storage, S3).
// ---------------------------------------------------------------------------

import type { CorrelationId, DataClassification, ISODateTime, OrgId, ProjectId, RepoId, Result } from "./common.types";

// ---- File metadata ----

/** Metadatos de un archivo almacenado */
export interface StoredFile {
  /** Ruta o key del objeto en el bucket */
  readonly key: string;
  /** Nombre del bucket */
  readonly bucket: string;
  /** Tamaño en bytes */
  readonly size: number;
  /** Tipo MIME del archivo */
  readonly mimeType: string;
  /** Hash SHA-256 del contenido */
  readonly sha256Hash: string;
  /** Clasificación de datos del archivo */
  readonly dataClassification: DataClassification;
  /** Timestamp de creación */
  readonly createdAt: ISODateTime;
  /** Timestamp de última modificación */
  readonly updatedAt: ISODateTime;
  /** Metadatos personalizados */
  readonly metadata?: Record<string, string>;
  /** Si el archivo es público */
  readonly isPublic: boolean;
}

/** Formatos de archivo permitidos por política */
export type AllowedMimeType =
  | "text/plain"
  | "text/csv"
  | "application/json"
  | "application/pdf"
  | "image/png"
  | "image/jpeg"
  | "image/gif"
  | "image/webp"
  | "image/svg+xml"
  | "audio/mpeg"
  | "audio/wav"
  | "audio/ogg"
  | "audio/webm"
  | "video/mp4";

// ---- Upload ----

/** Opciones de subida de archivo */
export interface UploadOptions {
  /** Bucket destino */
  readonly bucket: string;
  /** Clasificación de datos del archivo */
  readonly dataClassification: DataClassification;
  /** Metadatos personalizados */
  readonly metadata?: Record<string, string>;
  /** Tamaño máximo permitido en bytes */
  readonly maxSizeBytes?: number;
  /** Lista de tipos MIME permitidos (si no se especifica, usa la global) */
  readonly allowedMimeTypes?: readonly AllowedMimeType[];
  /** Política de retención en días (0 = permanente hasta eliminación manual) */
  readonly retentionDays?: number;
  /** Si debe ejecutarse escaneo de antivirus (default: true para uploads de usuario) */
  readonly scanForMalware?: boolean;
  /** ID de organización propietaria */
  readonly organizationId: OrgId;
  /** ID de proyecto propietario */
  readonly projectId: ProjectId;
  /** ID de repositorio asociado (si aplica) */
  readonly repositoryId?: RepoId;
}

// ---- Signed URL ----

/** Opciones para generación de URL firmada */
export interface SignedUrlOptions {
  /** Duración de la URL en segundos */
  readonly expiresInSeconds: number;
  /** Método HTTP permitido para la URL */
  readonly method: "GET" | "PUT";
  /** Content-Type forzado para PUTs */
  readonly contentType?: string;
}

// ---- Port ----

/**
 * Puerto de abstracción para almacenamiento de objetos.
 *
 * Los adaptadores implementan MinIO (desarrollo local), Supabase Storage
 * (administrado) o cualquier almacenamiento compatible con S3.
 *
 * Controles obligatorios:
 * - límites de tamaño
 * - allowlist de formatos
 * - validación MIME
 * - hash de contenido
 * - antivirus
 * - clasificación de datos
 * - metadatos
 * - URLs firmadas con expiración
 * - retención configurable
 * - eliminación verificable
 *
 * Los archivos nunca deben ser públicos por defecto.
 */
export interface ObjectStoragePort {
  /**
   * Sube un archivo al almacenamiento.
   *
   * @param key - Ruta o key del objeto.
   * @param content - Contenido binario del archivo.
   * @param mimeType - Tipo MIME declarado del archivo.
   * @param options - Opciones de subida (bucket, clasificación, metadatos, etc.).
   * @param correlationId - ID de correlación para trazabilidad.
   * @returns Metadatos del archivo almacenado.
   */
  upload(
    key: string,
    content: Buffer,
    mimeType: AllowedMimeType,
    options: UploadOptions,
    correlationId: CorrelationId,
  ): Promise<Result<StoredFile>>;

  /**
   * Descarga un archivo del almacenamiento.
   *
   * @param key - Ruta o key del objeto.
   * @param bucket - Bucket donde se encuentra el archivo.
   * @param correlationId - ID de correlación para trazabilidad.
   * @returns Contenido binario del archivo.
   */
  download(
    key: string,
    bucket: string,
    correlationId: CorrelationId,
  ): Promise<Result<Buffer>>;

  /**
   * Genera una URL firmada con tiempo de expiración.
   *
   * @param key - Ruta o key del objeto.
   * @param bucket - Bucket donde se encuentra el archivo.
   * @param options - Opciones de la URL firmada (expiración, método).
   * @param correlationId - ID de correlación para trazabilidad.
   * @returns URL firmada.
   */
  getSignedUrl(
    key: string,
    bucket: string,
    options: SignedUrlOptions,
    correlationId: CorrelationId,
  ): Promise<Result<string>>;

  /**
   * Elimina un archivo del almacenamiento. Debe ser verificable.
   *
   * @param key - Ruta o key del objeto.
   * @param bucket - Bucket donde se encuentra el archivo.
   * @param correlationId - ID de correlación para trazabilidad.
   */
  delete(
    key: string,
    bucket: string,
    correlationId: CorrelationId,
  ): Promise<Result<void>>;

  /**
   * Verifica si un archivo existe en el almacenamiento.
   *
   * @param key - Ruta o key del objeto.
   * @param bucket - Bucket donde se encuentra el archivo.
   * @param correlationId - ID de correlación para trazabilidad.
   * @returns true si el archivo existe.
   */
  exists(
    key: string,
    bucket: string,
    correlationId: CorrelationId,
  ): Promise<Result<boolean>>;

  /**
   * Obtiene los metadatos de un archivo sin descargarlo.
   *
   * @param key - Ruta o key del objeto.
   * @param bucket - Bucket donde se encuentra el archivo.
   * @param correlationId - ID de correlación para trazabilidad.
   * @returns Metadatos del archivo.
   */
  getMetadata(
    key: string,
    bucket: string,
    correlationId: CorrelationId,
  ): Promise<Result<StoredFile>>;
}
