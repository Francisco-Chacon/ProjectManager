// ---------------------------------------------------------------------------
// InverAI — SkillPort
// Abstraction for skill catalog management.
// ---------------------------------------------------------------------------

import type {
  CorrelationId,
  ISODateTime,
  OrgId,
  PaginatedResult,
  PaginationParams,
  UserId,
  Result,
} from "./common.types";

// ---- Skill status ----

/**
 * Estados del ciclo de vida de una skill.
 * Progresión: draft -> review -> approved -> (disabled | archived).
 */
export enum SkillStatus {
  Draft = "draft",
  Review = "review",
  Approved = "approved",
  Disabled = "disabled",
  Archived = "archived",
}

// ---- Skill tool ----

/** Herramienta asociada a una skill */
export interface SkillTool {
  /** Nombre de la herramienta */
  readonly name: string;
  /** Descripción funcional */
  readonly description: string;
  /** Comando a ejecutar (path relativo o absoluto) */
  readonly command: string;
  /** Argumentos permitidos */
  readonly allowedArgs: string[];
  /** Si requiere aprobación humana antes de ejecutarse */
  readonly requiresApproval: boolean;
}

/** Permisos requeridos por una skill */
export interface SkillPermissions {
  /** Acciones que la skill puede realizar */
  readonly actions: string[];
  /** Directorios a los que puede acceder */
  readonly allowedPaths: string[];
  /** Destinos de red permitidos */
  readonly allowedNetworkDestinations: string[];
  /** Recursos que puede leer */
  readonly readResources: string[];
  /** Recursos que puede modificar */
  readonly writeResources: string[];
}

// ---- Skill version ----

/** Versión específica de una skill */
export interface SkillVersion {
  /** Identificador de la versión */
  readonly id: string;
  /** ID de la skill padre */
  readonly skillId: string;
  /** Número de versión semántica */
  readonly version: string;
  /** Hash del contenido para verificación de integridad */
  readonly contentHash: string;
  /** Contenido de la skill (instrucciones, código, prompts) */
  readonly content: string;
  /** Changelog de esta versión */
  readonly changelog: string;
  /** Autor de la versión */
  readonly authorId: UserId;
  /** Timestamp de creación */
  readonly createdAt: ISODateTime;
  /** Si el escaneo de seguridad de esta versión fue aprobado */
  readonly securityScanPassed: boolean;
}

// ---- Skill ----

/** Skill completa con todas sus versiones y metadatos */
export interface Skill {
  /** Identificador único de la skill */
  readonly id: string;
  /** Nombre de la skill */
  readonly name: string;
  /** Descripción funcional */
  readonly description: string;
  /** Estado actual */
  readonly status: SkillStatus;
  /** Versión activa actual */
  readonly activeVersion: string;
  /** Lista de todas las versiones */
  readonly versions: SkillVersion[];
  /** Herramientas expuestas */
  readonly tools: SkillTool[];
  /** Permisos requeridos */
  readonly permissions: SkillPermissions;
  /** Etiquetas de categorización */
  readonly tags: string[];
  /** ID de organización propietaria */
  readonly organizationId: OrgId;
  /** Autor original */
  readonly authorId: UserId;
  /** Timestamp de creación */
  readonly createdAt: ISODateTime;
  /** Timestamp de última modificación */
  readonly updatedAt: ISODateTime;
  /** Timestamp de aprobación */
  readonly approvedAt?: ISODateTime;
  /** Usuario que aprobó */
  readonly approvedBy?: UserId;
  /** Timestamp de archivado */
  readonly archivedAt?: ISODateTime;
}

// ---- Skill import descriptor ----

/** Datos necesarios para importar una nueva skill */
export interface SkillImport {
  readonly name: string;
  readonly description: string;
  readonly content: string;
  readonly tools: SkillTool[];
  readonly permissions: SkillPermissions;
  readonly tags: string[];
}

// ---- Port ----

/**
 * Puerto de abstracción para el catálogo de skills.
 *
 * Las skills son configuraciones versionadas que definen herramientas
 * y permisos explícitos para los agentes.
 *
 * Ciclo de vida:
 * - draft: creada, no usable en producción
 * - review: en proceso de revisión de seguridad y calidad
 * - approved: disponible para uso en tareas
 * - disabled: temporalmente deshabilitada
 * - archived: retirada permanentemente
 *
 * Ninguna ejecución libre aportada por usuarios comunes.
 * SkillOpt solo produce skills candidatas en procesos offline.
 */
export interface SkillPort {
  /**
   * Importa una nueva skill en estado `draft`.
   *
   * @param skill - Datos de la skill a importar.
   * @param organizationId - Organización propietaria.
   * @param authorId - Usuario que importa.
   * @param correlationId - ID de correlación.
   * @returns Skill creada.
   */
  importSkill(
    skill: SkillImport,
    organizationId: OrgId,
    authorId: UserId,
    correlationId: CorrelationId,
  ): Promise<Result<Skill>>;

  /**
   * Aprueba una skill, moviéndola de `review` a `approved`.
   * Requiere permisos de revisor o administrador.
   *
   * @param skillId - ID de la skill a aprobar.
   * @param approverId - Usuario que aprueba.
   * @param correlationId - ID de correlación.
   * @returns Skill aprobada.
   */
  approveSkill(
    skillId: string,
    approverId: UserId,
    correlationId: CorrelationId,
  ): Promise<Result<Skill>>;

  /**
   * Deshabilita una skill aprobada. No se elimina, queda en `disabled`.
   *
   * @param skillId - ID de la skill a deshabilitar.
   * @param reason - Motivo de la deshabilitación.
   * @param correlationId - ID de correlación.
   * @returns Skill deshabilitada.
   */
  disableSkill(
    skillId: string,
    reason: string,
    correlationId: CorrelationId,
  ): Promise<Result<Skill>>;

  /**
   * Archiva una skill. Estado final.
   *
   * @param skillId - ID de la skill a archivar.
   * @param correlationId - ID de correlación.
   */
  archiveSkill(
    skillId: string,
    correlationId: CorrelationId,
  ): Promise<Result<void>>;

  /**
   * Obtiene una skill por ID, incluyendo todas sus versiones.
   *
   * @param skillId - ID de la skill.
   * @param correlationId - ID de correlación.
   * @returns Skill completa.
   */
  getSkill(
    skillId: string,
    correlationId: CorrelationId,
  ): Promise<Result<Skill>>;

  /**
   * Lista skills con filtros y paginación.
   *
   * @param organizationId - Organización propietaria.
   * @param statuses - Filtrar por estados (si no se especifica, todas).
   * @param tags - Filtrar por etiquetas.
   * @param pagination - Parámetros de paginación.
   * @param correlationId - ID de correlación.
   * @returns Lista paginada de skills.
   */
  listSkills(
    organizationId: OrgId,
    statuses: SkillStatus[] | undefined,
    tags: string[] | undefined,
    pagination: PaginationParams,
    correlationId: CorrelationId,
  ): Promise<Result<PaginatedResult<Skill>>>;

  /**
   * Crea una nueva versión de una skill existente.
   *
   * @param skillId - ID de la skill a versionar.
   * @param newContent - Nuevo contenido.
   * @param changelog - Descripción de cambios.
   * @param authorId - Autor de la nueva versión.
   * @param correlationId - ID de correlación.
   * @returns Skill actualizada con la nueva versión.
   */
  versionSkill(
    skillId: string,
    newContent: string,
    changelog: string,
    authorId: UserId,
    correlationId: CorrelationId,
  ): Promise<Result<Skill>>;

  /**
   * Envía una skill a revisión (draft -> review).
   *
   * @param skillId - ID de la skill.
   * @param correlationId - ID de correlación.
   * @returns Skill en revisión.
   */
  submitForReview(
    skillId: string,
    correlationId: CorrelationId,
  ): Promise<Result<Skill>>;
}
