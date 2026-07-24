import type { OrgId, UserId } from "@inverai/contracts";
import type { SkillState } from "../state-machines/skill.state.js";

/**
 * Herramienta que una skill tiene permiso de utilizar.
 */
export interface SkillTool {
  /** Nombre de la herramienta (ej: "read_file", "bash", "web_search") */
  readonly name: string;

  /** Descripción de cómo la skill usa esta herramienta */
  readonly description: string;

  /** Argumentos permitidos o restricciones */
  readonly constraints?: Record<string, unknown>;
}

/**
 * Permiso específico requerido por una skill.
 */
export interface SkillPermission {
  /** Recurso sobre el que aplica (ej: "file_system", "network", "process") */
  readonly resource: string;

  /** Acción permitida (ej: "read", "write", "execute") */
  readonly action: string;

  /** Alcance — paths, dominios, comandos específicos */
  readonly scope?: string[];
}

/**
 * Versión histórica de una skill.
 */
export interface SkillVersion {
  /** Número de versión semántica */
  readonly version: string;

  /** Commit o hash de la versión */
  readonly commit: string;

  /** Descripción de cambios en esta versión */
  readonly changelog: string;

  /** Usuario que publicó esta versión */
  readonly publishedBy: UserId;

  /** Timestamp de publicación */
  readonly publishedAt: string;
}

/**
 * Entidad: Skill.
 * Representa una skill versionada que los agentes pueden cargar
 * durante la ejecución de tareas.
 *
 * SkillOpt solo produce skills en estado draft.
 * La publicación requiere revisión, pruebas, PR y aprobación.
 */
export interface Skill {
  readonly id: string;

  /** Organización propietaria (null = skill del sistema) */
  readonly orgId: OrgId | null;

  /** Nombre único de la skill */
  readonly name: string;

  /** Descripción de lo que hace la skill */
  readonly description: string;

  /** Versión actual en uso */
  readonly version: string;

  /** URL del repositorio fuente */
  readonly sourceUrl: string;

  /** Commit específico de la versión actual */
  readonly sourceCommit: string;

  /** Estado en la máquina de estados */
  readonly status: SkillState;

  /** Herramientas que la skill puede utilizar */
  readonly tools: SkillTool[];

  /** Permisos que la skill requiere */
  readonly permissions: SkillPermission[];

  /** Usuario que creó la skill (o "skillopt" si fue generada) */
  readonly createdBy: string;

  /** Usuario que revisó la skill */
  readonly reviewedBy?: UserId;

  /** Usuario que aprobó la skill */
  readonly approvedBy?: UserId;

  /** Historial de versiones */
  readonly versions: SkillVersion[];

  /** Timestamp de creación */
  readonly createdAt: string;

  /** Timestamp de última actualización */
  readonly updatedAt: string;
}
