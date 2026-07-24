// ---------------------------------------------------------------------------
// InverAI — CachePort
// Abstraction for caching (Redis).
// ---------------------------------------------------------------------------

import type { CorrelationId, ISODateTime, Result } from "./common.types";

// ---- Cache entry ----

/** Entrada de caché con metadatos */
export interface CacheEntry<T = unknown> {
  /** Clave de la entrada */
  readonly key: string;
  /** Valor almacenado */
  readonly value: T;
  /** TTL en segundos (0 = sin expiración) */
  readonly ttlSeconds: number;
  /** Timestamp de creación */
  readonly createdAt: ISODateTime;
  /** Timestamp de expiración (si tiene TTL) */
  readonly expiresAt?: ISODateTime;
  /** Cantidad de veces que se ha leído (hits) */
  readonly hitCount: number;
}

// ---- Cache options ----

/** Opciones para escritura en caché */
export interface CacheSetOptions {
  /** TTL en segundos */
  readonly ttlSeconds: number;
  /** Solo escribir si la clave no existe (NX) */
  readonly onlyIfNotExists?: boolean;
  /** Solo escribir si la clave ya existe (XX) */
  readonly onlyIfExists?: boolean;
}

// ---- Port ----

/**
 * Puerto de abstracción para caché.
 *
 * Implementación inicial: Redis.
 *
 * Usos permitidos:
 * - Caché de respuestas frecuentes
 * - Almacenamiento temporal de resultados intermedios
 * - Coordinación de estado efímero
 *
 * Redis NO debe usarse como almacenamiento permanente.
 * Toda información crítica debe persistir en PostgreSQL.
 */
export interface CachePort {
  /**
   * Obtiene un valor de la caché.
   *
   * @param key - Clave a buscar.
   * @param correlationId - ID de correlación.
   * @returns Entrada de caché o null si no existe.
   */
  get<T = unknown>(
    key: string,
    correlationId: CorrelationId,
  ): Promise<Result<CacheEntry<T> | null>>;

  /**
   * Almacena un valor en la caché.
   *
   * @param key - Clave bajo la cual almacenar.
   * @param value - Valor a almacenar.
   * @param options - Opciones (TTL, condiciones NX/XX).
   * @param correlationId - ID de correlación.
   * @returns Entrada de caché creada.
   */
  set<T = unknown>(
    key: string,
    value: T,
    options: CacheSetOptions,
    correlationId: CorrelationId,
  ): Promise<Result<CacheEntry<T>>>;

  /**
   * Elimina una entrada de la caché.
   *
   * @param key - Clave a eliminar.
   * @param correlationId - ID de correlación.
   */
  delete(
    key: string,
    correlationId: CorrelationId,
  ): Promise<Result<void>>;

  /**
   * Verifica si una clave existe en la caché.
   *
   * @param key - Clave a verificar.
   * @param correlationId - ID de correlación.
   * @returns true si la clave existe y no ha expirado.
   */
  exists(
    key: string,
    correlationId: CorrelationId,
  ): Promise<Result<boolean>>;

  /**
   * Obtiene el TTL restante de una clave en segundos.
   *
   * @param key - Clave a consultar.
   * @param correlationId - ID de correlación.
   * @returns TTL en segundos (-1 si no expira, -2 si no existe).
   */
  ttl(
    key: string,
    correlationId: CorrelationId,
  ): Promise<Result<number>>;

  /**
   * Elimina todas las entradas que coinciden con un patrón.
   *
   * @param pattern - Patrón glob-style (ej. "session:*").
   * @param correlationId - ID de correlación.
   * @returns Cantidad de claves eliminadas.
   */
  deleteByPattern(
    pattern: string,
    correlationId: CorrelationId,
  ): Promise<Result<number>>;

  /**
   * Obtiene múltiples valores en una sola operación.
   *
   * @param keys - Lista de claves a obtener.
   * @param correlationId - ID de correlación.
   * @returns Mapa de clave -> entrada (solo claves existentes).
   */
  mget<T = unknown>(
    keys: string[],
    correlationId: CorrelationId,
  ): Promise<Result<Map<string, CacheEntry<T>>>>;
}
