// ---------------------------------------------------------------------------
// InverAI — MemoryPort
// Abstraction for persistent memory (Engram).
// ---------------------------------------------------------------------------

import type {
  CorrelationId,
  DataClassification,
  ISODateTime,
  OrgId,
  PaginatedResult,
  PaginationParams,
  ProjectId,
  RepoId,
  SessionId,
  TaskId,
  UserId,
  Result,
} from "./common.types";

// ---- Memory types ----

/**
 * Tipos de memoria del sistema Engram.
 * Cada tipo tiene un propósito y ciclo de vida diferente.
 */
export enum MemoryType {
  /** Información efímera de una sesión de trabajo activa */
  Working = "working",
  /** Eventos, experiencias y contexto temporal */
  Episodic = "episodic",
  /** Hechos, conceptos y conocimiento declarativo */
  Semantic = "semantic",
  /** Procedimientos, workflows y know-how */
  Procedural = "procedural",
  /** Conocimiento específico de la organización */
  Organizational = "organizational",
  /** Decisiones técnicas, ADRs y su contexto */
  Decision = "decision",
}

/** Nivel de confianza de una memoria */
export type ConfidenceLevel = "low" | "medium" | "high" | "verified";

/** Estado del ciclo de vida de una memoria */
export type MemoryStatus =
  | "captured"
  | "classified"
  | "consolidated"
  | "approved"
  | "archived"
  | "expired"
  | "conflicting";

// ---- Memory entity ----

/** Relación con el contenido original del cual se derivó la memoria */
export interface MemoryProvenance {
  /** Tipo de fuente (documento, conversación, commit, issue, etc.) */
  readonly sourceType: string;
  /** Identificador de la fuente */
  readonly sourceId: string;
  /** Versión o commit de la fuente */
  readonly sourceVersion?: string;
  /** URL de la fuente si está disponible */
  readonly sourceUrl?: string;
}

/** Entidad de memoria completa */
export interface Memory {
  /** Identificador único de la memoria */
  readonly id: string;
  /** Tipo de memoria */
  readonly type: MemoryType;
  /** Contenido principal de la memoria */
  readonly content: string;
  /** Embedding vectorial del contenido (para búsqueda semántica) */
  readonly embedding?: number[];
  /** Resumen ejecutivo para recuperación rápida */
  readonly summary?: string;
  /** Etiquetas para categorización y filtrado */
  readonly tags: string[];
  /** Nivel de confianza de la información */
  readonly confidence: ConfidenceLevel;
  /** Clasificación de datos */
  readonly dataClassification: DataClassification;
  /** Estado del ciclo de vida */
  readonly status: MemoryStatus;
  /** Procedencia del contenido original */
  readonly provenance: MemoryProvenance;
  /** ID de organización propietaria */
  readonly organizationId: OrgId;
  /** ID de proyecto (si la memoria es específica a un proyecto) */
  readonly projectId?: ProjectId;
  /** ID de repositorio (si la memoria es específica a un repo) */
  readonly repositoryId?: RepoId;
  /** ID de tarea que generó la memoria */
  readonly taskId?: TaskId;
  /** ID de sesión donde se originó */
  readonly sessionId?: SessionId;
  /** Autor de la memoria */
  readonly authorId: UserId;
  /** Número de versión (incremental, 1 = primera versión) */
  readonly version: number;
  /** Referencia a la memoria padre (si es una nueva versión) */
  readonly parentId?: string;
  /** Timestamp de creación */
  readonly createdAt: ISODateTime;
  /** Timestamp de última modificación */
  readonly updatedAt: ISODateTime;
  /** Timestamp de expiración (si aplica) */
  readonly expiresAt?: ISODateTime;
  /** Timestamp de archivado (si está archivada) */
  readonly archivedAt?: ISODateTime;
  /** Metadatos extensibles */
  readonly metadata?: Record<string, unknown>;
}

// ---- Memory filters ----

/** Filtros para búsqueda y recuperación de memorias */
export interface MemoryFilter {
  /** Filtrar por tipo de memoria */
  readonly types?: MemoryType[];
  /** Filtrar por estado */
  readonly statuses?: MemoryStatus[];
  /** Filtrar por nivel de confianza mínimo */
  readonly minConfidence?: ConfidenceLevel;
  /** Filtrar por clasificación de datos máxima */
  readonly maxDataClassification?: DataClassification;
  /** Filtrar por etiquetas (AND lógico) */
  readonly tags?: string[];
  /** Buscar en contenido (texto libre) */
  readonly textQuery?: string;
  /** Buscar por similitud semántica (requiere embedding) */
  readonly semanticQuery?: string;
  /** Filtrar por IDs de tarea */
  readonly taskIds?: TaskId[];
  /** Filtrar por IDs de sesión */
  readonly sessionIds?: SessionId[];
  /** Filtrar por rango de fechas de creación */
  readonly createdAfter?: ISODateTime;
  /** Filtrar por rango de fechas de creación */
  readonly createdBefore?: ISODateTime;
  /** Filtrar solo memorias no expiradas */
  readonly onlyActive?: boolean;
}

// ---- Search result ----

/** Resultado de una búsqueda de memorias */
export interface MemorySearchResult {
  /** Memoria encontrada */
  readonly memory: Memory;
  /** Score de relevancia (0-1) para búsquedas semánticas */
  readonly relevanceScore?: number;
  /** Distancia del embedding (menor = más similar) */
  readonly vectorDistance?: number;
  /** Fragmento del contenido que coincide con la búsqueda textual */
  readonly matchSnippet?: string;
}

// ---- Conflict ----

/** Conflicto detectado entre memorias */
export interface MemoryConflict {
  /** ID del conflicto */
  readonly id: string;
  /** Memoria A en conflicto */
  readonly memoryA: Memory;
  /** Memoria B en conflicto */
  readonly memoryB: Memory;
  /** Descripción del conflicto detectado */
  readonly description: string;
  /** Tipo de conflicto (contradicción, duplicación, desactualización) */
  readonly conflictType: "contradiction" | "duplication" | "staleness";
  /** Timestamp de detección */
  readonly detectedAt: ISODateTime;
  /** Si el conflicto fue resuelto */
  readonly resolved: boolean;
  /** Cómo se resolvió (si aplica) */
  readonly resolution?: string;
}

// ---- Port ----

/**
 * Puerto de abstracción para memoria persistente (Engram).
 *
 * La memoria es una capacidad lógica interna, no una base de datos
 * ni una dependencia externa obligatoria.
 *
 * Responsabilidades:
 * - capturar, clasificar, normalizar, consolidar, recuperar,
 *   versionar, detectar conflictos, aprobar, archivar, caducar,
 *   exportar y eliminar memorias.
 *
 * Aislamiento obligatorio por organización, proyecto, repositorio,
 * rol y clasificación de datos.
 *
 * Ninguna memoria recuperada puede conceder permisos o modificar políticas.
 * Toda memoria debe conservar fuente, versión, fecha, autor, clasificación,
 * permisos, nivel de confianza y relación con el contenido original.
 */
export interface MemoryPort {
  /**
   * Captura una nueva memoria a partir de contenido y metadatos.
   * El estado inicial es `captured`.
   *
   * @param memory - Datos de la memoria a capturar (sin id, version, timestamps).
   * @param correlationId - ID de correlación.
   * @returns Memoria capturada con ID y metadatos generados.
   */
  capture(
    memory: Omit<Memory, "id" | "version" | "status" | "createdAt" | "updatedAt">,
    correlationId: CorrelationId,
  ): Promise<Result<Memory>>;

  /**
   * Clasifica una memoria asignándole tipo, tags y nivel de confianza.
   *
   * @param memoryId - ID de la memoria a clasificar.
   * @param correlationId - ID de correlación.
   * @returns Memoria clasificada.
   */
  classify(
    memoryId: string,
    correlationId: CorrelationId,
  ): Promise<Result<Memory>>;

  /**
   * Normaliza el contenido de una memoria (formato, referencias, duplicados).
   *
   * @param memoryId - ID de la memoria a normalizar.
   * @param correlationId - ID de correlación.
   * @returns Memoria normalizada.
   */
  normalize(
    memoryId: string,
    correlationId: CorrelationId,
  ): Promise<Result<Memory>>;

  /**
   * Consolida memorias relacionadas en una representación unificada.
   *
   * @param memoryIds - IDs de las memorias a consolidar.
   * @param correlationId - ID de correlación.
   * @returns Memoria consolidada resultante.
   */
  consolidate(
    memoryIds: string[],
    correlationId: CorrelationId,
  ): Promise<Result<Memory>>;

  /**
   * Recupera memorias según filtros y contexto del solicitante.
   * Aplica filtros de autorización automáticamente.
   *
   * @param organizationId - Organización del solicitante.
   * @param filter - Filtros de búsqueda.
   * @param pagination - Parámetros de paginación.
   * @param correlationId - ID de correlación.
   * @returns Resultados paginados de búsqueda de memorias.
   */
  retrieve(
    organizationId: OrgId,
    filter: MemoryFilter,
    pagination: PaginationParams,
    correlationId: CorrelationId,
  ): Promise<Result<PaginatedResult<MemorySearchResult>>>;

  /**
   * Crea una nueva versión de una memoria existente.
   *
   * @param memoryId - ID de la memoria a versionar.
   * @param newContent - Nuevo contenido de la memoria.
   * @param correlationId - ID de correlación.
   * @returns Nueva versión de la memoria.
   */
  version(
    memoryId: string,
    newContent: string,
    correlationId: CorrelationId,
  ): Promise<Result<Memory>>;

  /**
   * Detecta conflictos entre memorias.
   *
   * @param organizationId - Organización a evaluar.
   * @param correlationId - ID de correlación.
   * @returns Lista de conflictos detectados.
   */
  detectConflicts(
    organizationId: OrgId,
    correlationId: CorrelationId,
  ): Promise<Result<MemoryConflict[]>>;

  /**
   * Aprueba una memoria, marcándola como fuente autorizada.
   * Requiere permisos de revisor o administrador.
   *
   * @param memoryId - ID de la memoria a aprobar.
   * @param approverId - ID del usuario que aprueba.
   * @param correlationId - ID de correlación.
   * @returns Memoria aprobada.
   */
  approve(
    memoryId: string,
    approverId: UserId,
    correlationId: CorrelationId,
  ): Promise<Result<Memory>>;

  /**
   * Archiva una memoria (no se elimina, queda en estado `archived`).
   *
   * @param memoryId - ID de la memoria a archivar.
   * @param correlationId - ID de correlación.
   */
  archive(
    memoryId: string,
    correlationId: CorrelationId,
  ): Promise<Result<void>>;

  /**
   * Expira memorias que superaron su fecha de expiración.
   *
   * @param organizationId - Organización a procesar.
   * @param correlationId - ID de correlación.
   * @returns Cantidad de memorias expiradas.
   */
  expire(
    organizationId: OrgId,
    correlationId: CorrelationId,
  ): Promise<Result<number>>;

  /**
   * Exporta memorias en un formato portable.
   *
   * @param organizationId - Organización propietaria.
   * @param filter - Filtros para seleccionar qué exportar.
   * @param correlationId - ID de correlación.
   * @returns Datos exportados en formato JSON.
   */
  exportMemories(
    organizationId: OrgId,
    filter: MemoryFilter,
    correlationId: CorrelationId,
  ): Promise<Result<string>>;

  /**
   * Elimina físicamente una memoria. Acción irreversible.
   * Requiere permisos de administrador.
   *
   * @param memoryId - ID de la memoria a eliminar.
   * @param correlationId - ID de correlación.
   */
  delete(
    memoryId: string,
    correlationId: CorrelationId,
  ): Promise<Result<void>>;
}
