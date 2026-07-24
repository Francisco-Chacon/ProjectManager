// ---------------------------------------------------------------------------
// InverAI — ComponentRegistryPort
// Abstraction for external component registry.
// ---------------------------------------------------------------------------

import type {
  CorrelationId,
  ISODateTime,
  PaginatedResult,
  PaginationParams,
  Result,
  UserId,
} from "./common.types";

// ---- Component status ----

/** Estado de un componente externo registrado */
export enum ComponentStatus {
  /** Registrado, pendiente de revisión */
  Pending = "pending",
  /** Aprobado para uso */
  Approved = "approved",
  /** Rechazado (no cumple requisitos) */
  Rejected = "rejected",
  /** Deshabilitado temporalmente */
  Disabled = "disabled",
  /** Retirado permanentemente */
  Retired = "retired",
}

/** Tipo de componente externo */
export type ComponentType =
  | "model_provider"
  | "agent_runtime"
  | "storage_provider"
  | "mcp_server"
  | "github_app"
  | "secret_manager"
  | "observability_tool"
  | "security_tool";

// ---- Component record ----

/** Registro completo de un componente externo */
export interface ComponentRecord {
  /** Identificador único del componente */
  readonly id: string;
  /** Nombre del componente */
  readonly name: string;
  /** Tipo de componente */
  readonly type: ComponentType;
  /** Versión o commit */
  readonly version: string;
  /** Hash de verificación (imagen, binario, etc.) */
  readonly hash: string;
  /** Origen (URL del repo, registry, etc.) */
  readonly origin: string;
  /** Licencia */
  readonly license: string;
  /** Estado actual */
  readonly status: ComponentStatus;
  /** Responsable de la evaluación */
  readonly evaluatorId?: UserId;
  /** Fecha de evaluación */
  readonly evaluatedAt?: ISODateTime;
  /** Vulnerabilidades conocidas */
  readonly vulnerabilities: string[];
  /** Mecanismo de actualización */
  readonly updateMechanism: string;
  /** Estrategia de rollback */
  readonly rollbackStrategy: string;
  /** Timestamp de registro */
  readonly registeredAt: ISODateTime;
  /** Timestamp de última actualización */
  readonly updatedAt: ISODateTime;
  /** Metadatos adicionales */
  readonly metadata?: Record<string, unknown>;
}

// ---- Port ----

/**
 * Puerto de abstracción para el registro de componentes externos.
 *
 * Cada componente externo debe registrar:
 * - nombre
 * - origen
 * - licencia
 * - versión o commit
 * - hash o digest
 * - responsable
 * - fecha de evaluación
 * - vulnerabilidades
 * - mecanismo de actualización
 * - estrategia de rollback
 */
export interface ComponentRegistryPort {
  /**
   * Registra un nuevo componente externo en estado `pending`.
   *
   * @param component - Datos del componente a registrar (sin id ni timestamps).
   * @param correlationId - ID de correlación.
   * @returns Componente registrado.
   */
  registerComponent(
    component: Omit<ComponentRecord, "id" | "status" | "registeredAt" | "updatedAt" | "evaluatedAt" | "vulnerabilities">,
    correlationId: CorrelationId,
  ): Promise<Result<ComponentRecord>>;

  /**
   * Aprueba un componente después de la revisión de seguridad y licencia.
   *
   * @param componentId - ID del componente.
   * @param evaluatorId - Usuario que aprueba.
   * @param vulnerabilities - Vulnerabilidades encontradas durante la revisión.
   * @param correlationId - ID de correlación.
   * @returns Componente aprobado.
   */
  approveComponent(
    componentId: string,
    evaluatorId: UserId,
    vulnerabilities: string[],
    correlationId: CorrelationId,
  ): Promise<Result<ComponentRecord>>;

  /**
   * Rechaza un componente con el motivo.
   *
   * @param componentId - ID del componente.
   * @param reason - Motivo del rechazo.
   * @param correlationId - ID de correlación.
   * @returns Componente rechazado.
   */
  rejectComponent(
    componentId: string,
    reason: string,
    correlationId: CorrelationId,
  ): Promise<Result<ComponentRecord>>;

  /**
   * Obtiene un componente por ID.
   *
   * @param componentId - ID del componente.
   * @param correlationId - ID de correlación.
   * @returns Componente encontrado.
   */
  getComponent(
    componentId: string,
    correlationId: CorrelationId,
  ): Promise<Result<ComponentRecord>>;

  /**
   * Lista componentes registrados con filtros.
   *
   * @param type - Filtrar por tipo de componente.
   * @param status - Filtrar por estado.
   * @param pagination - Parámetros de paginación.
   * @param correlationId - ID de correlación.
   * @returns Lista paginada de componentes.
   */
  listComponents(
    type: ComponentType | undefined,
    status: ComponentStatus | undefined,
    pagination: PaginationParams,
    correlationId: CorrelationId,
  ): Promise<Result<PaginatedResult<ComponentRecord>>>;

  /**
   * Deshabilita un componente aprobado.
   *
   * @param componentId - ID del componente.
   * @param reason - Motivo de la deshabilitación.
   * @param correlationId - ID de correlación.
   * @returns Componente deshabilitado.
   */
  disableComponent(
    componentId: string,
    reason: string,
    correlationId: CorrelationId,
  ): Promise<Result<ComponentRecord>>;

  /**
   * Retira un componente permanentemente.
   *
   * @param componentId - ID del componente.
   * @param correlationId - ID de correlación.
   */
  retireComponent(
    componentId: string,
    correlationId: CorrelationId,
  ): Promise<Result<void>>;

  /**
   * Actualiza la versión o hash de un componente (ej. después de un upgrade).
   *
   * @param componentId - ID del componente.
   * @param newVersion - Nueva versión.
   * @param newHash - Nuevo hash.
   * @param correlationId - ID de correlación.
   * @returns Componente actualizado.
   */
  updateComponentVersion(
    componentId: string,
    newVersion: string,
    newHash: string,
    correlationId: CorrelationId,
  ): Promise<Result<ComponentRecord>>;
}
