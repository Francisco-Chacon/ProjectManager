import type { OrgId, ProjectId } from "@inverai/contracts";

/**
 * Estados posibles de un proyecto.
 */
export type ProjectStatus = "active" | "archived" | "suspended";

/**
 * Configuración del proyecto.
 */
export interface ProjectConfig {
  /** Lenguaje principal del proyecto (para defaults de scaffolding) */
  readonly primaryLanguage: string;

  /** Framework principal si aplica */
  readonly primaryFramework?: string;

  /** Branch por defecto para nuevas tareas */
  readonly defaultBranch: string;

  /** Si las tareas requieren aprobación antes de ejecutarse */
  readonly requireTaskApproval: boolean;

  /** Si se deben ejecutar tests automáticamente después de cambios */
  readonly autoRunTests: boolean;

  /** Modelo de IA preferido para este proyecto */
  readonly preferredModel?: string;

  /** Proveedor de IA preferido */
  readonly preferredProvider?: string;

  /** Reglas de linting o convenciones específicas del proyecto */
  readonly customRules?: string;
}

/**
 * Entidad: Proyecto.
 * Pertenece a una organización y agrupa repositorios, tareas y conversaciones.
 */
export interface Project {
  readonly id: ProjectId;

  /** Organización propietaria */
  readonly orgId: OrgId;

  /** Nombre del proyecto */
  readonly name: string;

  /** Slug único dentro de la organización */
  readonly slug: string;

  /** Descripción del proyecto */
  readonly description: string;

  /** Estado actual */
  readonly status: ProjectStatus;

  /** Configuración específica del proyecto */
  readonly config: ProjectConfig;

  /** Timestamp de creación */
  readonly createdAt: string;

  /** Timestamp de última actualización */
  readonly updatedAt: string;
}
