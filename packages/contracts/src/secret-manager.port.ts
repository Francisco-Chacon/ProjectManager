// ---------------------------------------------------------------------------
// InverAI — SecretManagerPort
// Abstraction for secrets management (Vault, cloud KMS, env files).
// ---------------------------------------------------------------------------

import type { CorrelationId, ISODateTime, Result } from "./common.types";

// ---- Secret descriptor ----

/** Descriptor de un secreto (sin incluir el valor) */
export interface SecretDescriptor {
  /** Identificador del secreto */
  readonly id: string;
  /** Nombre amigable */
  readonly name: string;
  /** Ruta o path del secreto en el gestor (ej. "inverai/production/db-password") */
  readonly path: string;
  /** Versión actual del secreto */
  readonly version: number;
  /** Timestamp de creación */
  readonly createdAt: ISODateTime;
  /** Timestamp de última rotación */
  readonly lastRotatedAt: ISODateTime;
  /** Si el secreto está activo */
  readonly isActive: boolean;
  /** Si está marcado para revocación */
  readonly isRevoked: boolean;
  /** Timestamp de expiración automática (si aplica) */
  readonly expiresAt?: ISODateTime;
  /** Metadatos adicionales */
  readonly metadata?: Record<string, string>;
}

// ---- Rotation ----

/** Resultado de una operación de rotación de secreto */
export interface SecretRotationResult {
  readonly secretId: string;
  readonly oldVersion: number;
  readonly newVersion: number;
  /** Timestamp de la rotación */
  readonly rotatedAt: ISODateTime;
  /** Si la rotación fue exitosa */
  readonly success: boolean;
  /** Si hay servicios que deben reiniciarse para usar la nueva versión */
  readonly requiresRestart: boolean;
  /** Lista de servicios afectados */
  readonly affectedServices?: string[];
}

// ---- Port ----

/**
 * Puerto de abstracción para gestión de secretos.
 *
 * En desarrollo local: archivos .env excluidos de Git.
 * En staging/piloto: gestor administrado (Vault o equivalente).
 *
 * Reglas innegociables:
 * - NUNCA registrar el valor de un secreto en logs.
 * - NUNCA copiar secretos a prompts, memorias, archivos, artefactos o PRs.
 * - Implementar rotación y revocación.
 */
export interface SecretManagerPort {
  /**
   * Obtiene el valor de un secreto.
   * El valor NUNCA debe loguearse ni exponerse.
   *
   * @param path - Ruta del secreto en el gestor.
   * @param version - Versión específica (si no se especifica, la actual).
   * @param correlationId - ID de correlación para trazabilidad.
   * @returns Valor del secreto (sin exponer en logs).
   */
  getSecret(
    path: string,
    version: number | undefined,
    correlationId: CorrelationId,
  ): Promise<Result<string>>;

  /**
   * Obtiene el descriptor de un secreto sin exponer su valor.
   *
   * @param path - Ruta del secreto en el gestor.
   * @param correlationId - ID de correlación para trazabilidad.
   * @returns Descriptor con metadatos (sin el valor).
   */
  describeSecret(
    path: string,
    correlationId: CorrelationId,
  ): Promise<Result<SecretDescriptor>>;

  /**
   * Rota un secreto generando una nueva versión.
   * La versión anterior permanece activa durante el período de transición.
   *
   * @param path - Ruta del secreto a rotar.
   * @param correlationId - ID de correlación para trazabilidad.
   * @returns Resultado de la rotación con versiones afectadas.
   */
  rotateSecret(
    path: string,
    correlationId: CorrelationId,
  ): Promise<Result<SecretRotationResult>>;

  /**
   * Revoca un secreto, invalidándolo inmediatamente.
   * Los servicios que dependen de él deben usar la nueva versión.
   *
   * @param path - Ruta del secreto a revocar.
   * @param correlationId - ID de correlación para trazabilidad.
   */
  revokeSecret(
    path: string,
    correlationId: CorrelationId,
  ): Promise<Result<void>>;

  /**
   * Lista los secretos disponibles (solo descriptores, sin valores).
   *
   * @param prefix - Prefijo de ruta para filtrar.
   * @param correlationId - ID de correlación para trazabilidad.
   * @returns Lista de descriptores de secretos.
   */
  listSecrets(
    prefix: string,
    correlationId: CorrelationId,
  ): Promise<Result<SecretDescriptor[]>>;
}
