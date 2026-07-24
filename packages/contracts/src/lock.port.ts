// ---------------------------------------------------------------------------
// InverAI — LockPort
// Abstraction for distributed locks (Redis).
// ---------------------------------------------------------------------------

import type { CorrelationId, ISODateTime, RepoId, TaskId, WorktreeId, Result } from "./common.types";

// ---- Lock info ----

/** Información de un lock distribuido */
export interface LockInfo {
  /** Identificador del lock */
  readonly lockId: string;
  /** Recurso sobre el que se aplica el lock */
  readonly resource: string;
  /** Identificador del dueño del lock */
  readonly ownerId: string;
  /** Timestamp de adquisición */
  readonly acquiredAt: ISODateTime;
  /** Duración del lock en ms (TTL) */
  readonly ttlMs: number;
  /** Timestamp de expiración automática */
  readonly expiresAt: ISODateTime;
  /** Metadatos del lock */
  readonly metadata?: LockMetadata;
}

/** Metadatos obligatorios de un lock de worktree */
export interface LockMetadata {
  /** ID de la tarea que posee el lock */
  readonly taskId: TaskId;
  /** ID de la ejecución actual */
  readonly runId: string;
  /** ID del usuario que inició la tarea */
  readonly userId: string;
  /** ID del repositorio */
  readonly repositoryId: RepoId;
  /** Rama sobre la que se trabaja */
  readonly branch: string;
  /** ID del worktree bloqueado */
  readonly worktreeId: WorktreeId;
}

// ---- Lock options ----

/** Opciones para adquirir un lock */
export interface LockOptions {
  /** Tiempo de vida del lock en ms */
  readonly ttlMs: number;
  /** Tiempo máximo de espera para adquirir el lock (0 = sin espera) */
  readonly waitTimeoutMs?: number;
  /** Intervalo de reintento de adquisición en ms */
  readonly retryIntervalMs?: number;
  /** Metadatos del lock (obligatorio para locks de worktree) */
  readonly metadata?: LockMetadata;
}

// ---- Port ----

/**
 * Puerto de abstracción para locks distribuidos.
 *
 * Implementación inicial: Redis (Redlock o similar).
 *
 * Reglas:
 * - Solo puede existir un escritor activo por worktree.
 * - Un lock debe asociar task_id, run_id, repository_id, branch y worktree.
 * - Los locks deben expirar automáticamente (TTL).
 * - Debe ser posible extender un lock antes de que expire.
 */
export interface LockPort {
  /**
   * Adquiere un lock distribuido sobre un recurso.
   *
   * @param resource - Identificador del recurso a bloquear (ej. worktree path).
   * @param ownerId - Identificador de quien solicita el lock (task_id o run_id).
   * @param options - Opciones del lock (TTL, espera, metadatos).
   * @param correlationId - ID de correlación.
   * @returns Información del lock adquirido.
   */
  acquire(
    resource: string,
    ownerId: string,
    options: LockOptions,
    correlationId: CorrelationId,
  ): Promise<Result<LockInfo>>;

  /**
   * Libera un lock distribuido.
   * Solo el dueño original puede liberarlo.
   *
   * @param resource - Identificador del recurso.
   * @param ownerId - Identificador del dueño (debe coincidir).
   * @param correlationId - ID de correlación.
   */
  release(
    resource: string,
    ownerId: string,
    correlationId: CorrelationId,
  ): Promise<Result<void>>;

  /**
   * Verifica si un recurso está bloqueado.
   *
   * @param resource - Identificador del recurso.
   * @param correlationId - ID de correlación.
   * @returns true si el recurso está bloqueado.
   */
  isLocked(
    resource: string,
    correlationId: CorrelationId,
  ): Promise<Result<boolean>>;

  /**
   * Extiende el TTL de un lock existente.
   * Útil para operaciones largas que requieren más tiempo.
   *
   * @param resource - Identificador del recurso.
   * @param ownerId - Identificador del dueño (debe coincidir).
   * @param additionalTtlMs - Tiempo adicional en ms.
   * @param correlationId - ID de correlación.
   * @returns Información actualizada del lock.
   */
  extend(
    resource: string,
    ownerId: string,
    additionalTtlMs: number,
    correlationId: CorrelationId,
  ): Promise<Result<LockInfo>>;

  /**
   * Obtiene información de un lock activo.
   *
   * @param resource - Identificador del recurso.
   * @param correlationId - ID de correlación.
   * @returns Información del lock o null si no existe.
   */
  getLockInfo(
    resource: string,
    correlationId: CorrelationId,
  ): Promise<Result<LockInfo | null>>;
}
