// ---------------------------------------------------------------------------
// InverAI — QueuePort
// Abstraction for job queues (BullMQ on Redis).
// ---------------------------------------------------------------------------

import type { CorrelationId, ISODateTime, TaskId, Result } from "./common.types";

// ---- Job descriptor ----

/** Estado de un trabajo en la cola */
export type JobStatus =
  | "waiting"
  | "active"
  | "completed"
  | "failed"
  | "delayed"
  | "paused"
  | "cancelled";

/** Datos mínimos de un trabajo */
export interface JobDescriptor {
  /** ID interno del trabajo */
  readonly jobId: string;
  /** Nombre de la cola */
  readonly queueName: string;
  /** Nombre del trabajo (tipo de tarea) */
  readonly jobName: string;
  /** Datos serializables del trabajo */
  readonly data: Record<string, unknown>;
  /** Estado actual */
  readonly status: JobStatus;
  /** Prioridad (mayor = más prioritario, 1 = default) */
  readonly priority: number;
  /** Cantidad de intentos realizados */
  readonly attemptsMade: number;
  /** Cantidad máxima de intentos */
  readonly maxAttempts: number;
  /** Timestamp de creación */
  readonly createdAt: ISODateTime;
  /** Timestamp de inicio de procesamiento (si aplica) */
  readonly startedAt?: ISODateTime;
  /** Timestamp de finalización (si aplica) */
  readonly completedAt?: ISODateTime;
  /** Delay configurado en ms */
  readonly delayMs?: number;
}

// ---- Job result ----

/** Resultado de un trabajo completado */
export interface JobResult {
  readonly jobId: string;
  readonly status: JobStatus;
  /** Datos de resultado del trabajo */
  readonly result: unknown;
  /** Mensaje de error si falló */
  readonly errorMessage?: string;
  /** Stack trace del error si falló */
  readonly errorStack?: string;
  /** Timestamp de finalización */
  readonly completedAt: ISODateTime;
  /** Duración total en ms */
  readonly durationMs: number;
}

// ---- Queue options ----

/** Opciones al encolar un trabajo */
export interface QueueJobOptions {
  /** Prioridad del trabajo */
  readonly priority?: number;
  /** Delay antes de procesar en ms */
  readonly delayMs?: number;
  /** Cantidad máxima de reintentos */
  readonly maxAttempts?: number;
  /** Backoff entre reintentos en ms */
  readonly backoffMs?: number;
  /** ID de tarea para trazabilidad */
  readonly taskId?: TaskId;
  /** Timeout del trabajo en ms */
  readonly timeoutMs?: number;
  /** Si el trabajo debe ser único (no duplicado) */
  readonly deduplicationKey?: string;
}

// ---- Port ----

/**
 * Puerto de abstracción para colas de trabajos.
 *
 * Implementación inicial: BullMQ sobre Redis.
 *
 * Requisitos:
 * - Cola durable
 * - Idempotencia (trabajos con clave de deduplicación)
 * - Recuperación después de fallos
 * - Prioridades
 * - Reintentos con backoff
 */
export interface QueuePort {
  /**
   * Agrega un trabajo a una cola.
   *
   * @param queueName - Nombre de la cola.
   * @param jobName - Nombre del trabajo (tipo).
   * @param data - Datos del trabajo.
   * @param options - Opciones de encolado (prioridad, delay, reintentos).
   * @param correlationId - ID de correlación.
   * @returns Descriptor del trabajo encolado.
   */
  addJob(
    queueName: string,
    jobName: string,
    data: Record<string, unknown>,
    options: QueueJobOptions,
    correlationId: CorrelationId,
  ): Promise<Result<JobDescriptor>>;

  /**
   * Obtiene el estado actual de un trabajo.
   *
   * @param queueName - Nombre de la cola.
   * @param jobId - ID del trabajo.
   * @param correlationId - ID de correlación.
   * @returns Descriptor del trabajo con estado actual.
   */
  getJobStatus(
    queueName: string,
    jobId: string,
    correlationId: CorrelationId,
  ): Promise<Result<JobDescriptor>>;

  /**
   * Obtiene el resultado de un trabajo completado.
   *
   * @param queueName - Nombre de la cola.
   * @param jobId - ID del trabajo.
   * @param correlationId - ID de correlación.
   * @returns Resultado del trabajo.
   */
  getJobResult(
    queueName: string,
    jobId: string,
    correlationId: CorrelationId,
  ): Promise<Result<JobResult>>;

  /**
   * Cancela un trabajo pendiente o en ejecución.
   *
   * @param queueName - Nombre de la cola.
   * @param jobId - ID del trabajo.
   * @param correlationId - ID de correlación.
   */
  cancelJob(
    queueName: string,
    jobId: string,
    correlationId: CorrelationId,
  ): Promise<Result<void>>;

  /**
   * Pausa una cola completa. Los trabajos nuevos se acumulan.
   *
   * @param queueName - Nombre de la cola.
   * @param correlationId - ID de correlación.
   */
  pauseQueue(
    queueName: string,
    correlationId: CorrelationId,
  ): Promise<Result<void>>;

  /**
   * Reanuda una cola pausada.
   *
   * @param queueName - Nombre de la cola.
   * @param correlationId - ID de correlación.
   */
  resumeQueue(
    queueName: string,
    correlationId: CorrelationId,
  ): Promise<Result<void>>;

  /**
   * Obtiene la cantidad de trabajos en cada estado para una cola.
   *
   * @param queueName - Nombre de la cola.
   * @param correlationId - ID de correlación.
   * @returns Conteo por estado.
   */
  getQueueMetrics(
    queueName: string,
    correlationId: CorrelationId,
  ): Promise<Result<Record<JobStatus, number>>>;
}
