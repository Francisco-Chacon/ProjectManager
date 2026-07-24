// ---------------------------------------------------------------------------
// InverAI — AuditPort
// Abstraction for audit logging.
// ---------------------------------------------------------------------------

import type {
  CorrelationId,
  CostInCents,
  ISODateTime,
  OrgId,
  PaginatedResult,
  PaginationParams,
  ProjectId,
  RepoId,
  SessionId,
  TaskId,
  RunId,
  UserId,
  Result,
} from "./common.types";

// ---- Audit event types ----

/** Categoría de evento de auditoría */
export type AuditEventType =
  | "authentication"
  | "authorization"
  | "task_created"
  | "task_started"
  | "task_completed"
  | "task_failed"
  | "task_cancelled"
  | "model_request"
  | "model_response"
  | "tool_execution"
  | "file_operation"
  | "git_operation"
  | "sandbox_created"
  | "sandbox_destroyed"
  | "secret_accessed"
  | "secret_rotated"
  | "memory_captured"
  | "memory_approved"
  | "skill_enabled"
  | "skill_disabled"
  | "component_registered"
  | "budget_exceeded"
  | "permission_violation"
  | "rate_limit_exceeded"
  | "configuration_changed";

/** Severidad de un evento de auditoría */
export type AuditSeverity = "debug" | "info" | "warning" | "error" | "critical";

/** Evento de auditoría completo */
export interface AuditEvent {
  /** Identificador único del evento */
  readonly id: string;
  /** Tipo de evento */
  readonly eventType: AuditEventType;
  /** Severidad */
  readonly severity: AuditSeverity;
  /** Mensaje descriptivo */
  readonly message: string;
  /** Datos estructurados del evento (nunca secretos) */
  readonly data: Record<string, unknown>;
  /** ID de organización */
  readonly organizationId: OrgId;
  /** ID de proyecto */
  readonly projectId?: ProjectId;
  /** ID de repositorio */
  readonly repositoryId?: RepoId;
  /** ID de tarea */
  readonly taskId?: TaskId;
  /** ID de ejecución */
  readonly runId?: RunId;
  /** ID de sesión */
  readonly sessionId?: SessionId;
  /** ID de usuario que realizó la acción */
  readonly actorId: UserId;
  /** ID de correlación */
  readonly correlationId: CorrelationId;
  /** Timestamp del evento */
  readonly timestamp: ISODateTime;
  /** Dirección IP de origen */
  readonly sourceIp?: string;
  /** User agent de origen */
  readonly userAgent?: string;
  /** Costo asociado al evento (si aplica) */
  readonly costInCents?: CostInCents;
  /** Modelo utilizado (si aplica) */
  readonly modelId?: string;
  /** Proveedor utilizado (si aplica) */
  readonly providerId?: string;
  /** Duración de la operación en ms */
  readonly durationMs?: number;
}

// ---- Audit query ----

/** Filtros para consulta de auditoría */
export interface AuditQuery {
  /** Filtrar por tipos de evento */
  readonly eventTypes?: AuditEventType[];
  /** Filtrar por severidad mínima */
  readonly minSeverity?: AuditSeverity;
  /** Filtrar por ID de tarea */
  readonly taskId?: TaskId;
  /** Filtrar por ID de ejecución */
  readonly runId?: RunId;
  /** Filtrar por ID de usuario actor */
  readonly actorId?: UserId;
  /** Filtrar por ID de correlación */
  readonly correlationId?: CorrelationId;
  /** Filtrar desde timestamp */
  readonly from?: ISODateTime;
  /** Filtrar hasta timestamp */
  readonly to?: ISODateTime;
  /** Búsqueda textual en mensaje */
  readonly textQuery?: string;
}

/** Resultado paginado de eventos de auditoría */
export type AuditResult = PaginatedResult<AuditEvent>;

// ---- Port ----

/**
 * Puerto de abstracción para auditoría.
 *
 * Registra acciones, costos, modelos, herramientas, archivos,
 * decisiones y resultados con trazabilidad completa.
 *
 * Los logs de auditoría NUNCA deben contener secretos,
 * tokens, contraseñas o datos sensibles.
 */
export interface AuditPort {
  /**
   * Registra un evento de auditoría.
   *
   * @param event - Datos del evento a registrar (sin id ni timestamp).
   * @param correlationId - ID de correlación.
   * @returns Evento registrado con ID y timestamp generados.
   */
  log(
    event: Omit<AuditEvent, "id" | "timestamp">,
    correlationId: CorrelationId,
  ): Promise<Result<AuditEvent>>;

  /**
   * Consulta eventos de auditoría con filtros.
   * Requiere permisos de administrador.
   *
   * @param organizationId - Organización a auditar.
   * @param query - Filtros de búsqueda.
   * @param pagination - Parámetros de paginación.
   * @param correlationId - ID de correlación.
   * @returns Resultados paginados de auditoría.
   */
  query(
    organizationId: OrgId,
    query: AuditQuery,
    pagination: PaginationParams,
    correlationId: CorrelationId,
  ): Promise<Result<AuditResult>>;

  /**
   * Obtiene un resumen agregado de eventos para un período.
   *
   * @param organizationId - Organización.
   * @param from - Inicio del período.
   * @param to - Fin del período.
   * @param correlationId - ID de correlación.
   * @returns Conteo de eventos por tipo.
   */
  getEventSummary(
    organizationId: OrgId,
    from: ISODateTime,
    to: ISODateTime,
    correlationId: CorrelationId,
  ): Promise<Result<Record<AuditEventType, number>>>;

  /**
   * Obtiene el costo total acumulado para un período.
   *
   * @param organizationId - Organización.
   * @param from - Inicio del período.
   * @param to - Fin del período.
   * @param correlationId - ID de correlación.
   * @returns Costo total en centavos de USD.
   */
  getTotalCost(
    organizationId: OrgId,
    from: ISODateTime,
    to: ISODateTime,
    correlationId: CorrelationId,
  ): Promise<Result<CostInCents>>;

  /**
   * Exporta eventos de auditoría a un formato portable (CSV/JSON).
   *
   * @param organizationId - Organización.
   * @param query - Filtros de búsqueda.
   * @param format - Formato de exportación.
   * @param correlationId - ID de correlación.
   * @returns Contenido exportado.
   */
  exportEvents(
    organizationId: OrgId,
    query: AuditQuery,
    format: "json" | "csv",
    correlationId: CorrelationId,
  ): Promise<Result<string>>;
}
