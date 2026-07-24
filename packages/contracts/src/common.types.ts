// ---------------------------------------------------------------------------
// InverAI — Common shared types
// Pure TypeScript types. No runtime code, no dependencies.
// ---------------------------------------------------------------------------

// ---- Branded / opaque identity types ----

/** Identificador único de organización */
export type OrgId = string & { readonly __brand: "OrgId" };

/** Identificador único de proyecto */
export type ProjectId = string & { readonly __brand: "ProjectId" };

/** Identificador único de repositorio */
export type RepoId = string & { readonly __brand: "RepoId" };

/** Identificador único de tarea */
export type TaskId = string & { readonly __brand: "TaskId" };

/** Identificador único de ejecución (run) */
export type RunId = string & { readonly __brand: "RunId" };

/** Identificador de correlación para trazabilidad distribuida */
export type CorrelationId = string & { readonly __brand: "CorrelationId" };

/** Identificador de ambiente de ejecución */
export type EnvironmentId = string & { readonly __brand: "EnvironmentId" };

/** Identificador único de usuario */
export type UserId = string & { readonly __brand: "UserId" };

/** Identificador único de sesión de trabajo */
export type SessionId = string & { readonly __brand: "SessionId" };

/** Identificador único de worktree / workspace */
export type WorktreeId = string & { readonly __brand: "WorktreeId" };

// ---- Data classification ----

/**
 * Nivel de clasificación de datos.
 * Determina controles de acceso, retención y residencia.
 */
export enum DataClassification {
  /** Información pública sin restricciones */
  Public = "public",
  /** Uso interno de la organización */
  Internal = "internal",
  /** Información confidencial con acceso restringido */
  Confidential = "confidential",
  /** Datos críticos con controles máximos */
  Restricted = "restricted",
}

// ---- Role types ----

/**
 * Roles del sistema RBAC.
 * Cada rol hereda los permisos del rol inferior.
 */
export enum SystemRole {
  Cliente = "cliente",
  Analista = "analista",
  Desarrollador = "desarrollador",
  Revisor = "revisor",
  Administrador = "administrador",
  Root = "root",
  AgenteIA = "agente_ia",
}

// ---- Request context passed across every layer ----

/**
 * Contexto mínimo obligatorio en toda operación del sistema.
 * El backend valida y propaga estos valores; el frontend NUNCA los inventa.
 */
export interface RequestContext {
  readonly organizationId: OrgId;
  readonly projectId: ProjectId;
  readonly userId: UserId;
  readonly correlationId: CorrelationId;
  readonly roles: SystemRole[];
  readonly permissions: string[];
}

// ---- Pagination ----

/** Parámetros genéricos de paginación */
export interface PaginationParams {
  /** Índice de la página (base 0) */
  readonly page: number;
  /** Cantidad máxima de registros por página */
  readonly pageSize: number;
  /** Campo por el cual ordenar */
  readonly sortBy?: string;
  /** Dirección del ordenamiento */
  readonly sortDirection?: "asc" | "desc";
}

/** Resultado paginado genérico */
export interface PaginatedResult<T> {
  readonly items: T[];
  readonly total: number;
  readonly page: number;
  readonly pageSize: number;
  readonly totalPages: number;
}

// ---- Timestamp helpers ----

/** Timestamp ISO-8601 */
export type ISODateTime = string & { readonly __brand: "ISODateTime" };

/** Marca de tiempo Unix en milisegundos */
export type UnixMillis = number & { readonly __brand: "UnixMillis" };

// ---- Money / Cost ----

/** Costo en la unidad mínima fraccionaria (centavos de USD) */
export type CostInCents = number & { readonly __brand: "CostInCents" };

/**
 * Descriptor de costo asociado a una operación con modelo.
 */
export interface CostRecord {
  readonly modelId: string;
  readonly providerId: string;
  readonly promptTokens: number;
  readonly completionTokens: number;
  readonly totalTokens: number;
  readonly costInCents: CostInCents;
}

// ---- Fallback policy ----

/**
 * Política de fallback para selección de modelo o proveedor.
 */
export interface FallbackPolicy {
  /** Orden de preferencia de proveedores (de mayor a menor prioridad) */
  readonly providerPreference: string[];
  /** Cantidad máxima de reintentos antes de fallar */
  readonly maxRetries: number;
  /** Tiempo máximo de espera entre reintentos (ms) */
  readonly retryDelayMs: number;
  /** Si debe usar un modelo más económico en caso de falla */
  readonly fallbackToCheaperModel: boolean;
}

// ---- AppError ----

export class AppError extends Error {
  readonly code: string;
  readonly details?: string;

  constructor(code: string, message: string, details?: string) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.details = details;
  }
}

// ---- Result wrapper ----

/**
 * Resultado tipado para operaciones que pueden fallar.
 * Evita lanzar excepciones como flujo de control.
 */
export type Result<T, E = Error> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E };
