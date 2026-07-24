import type { OrgId } from "@inverai/contracts";
import type { DataClassification } from "../value-objects/data-classification.js";

/**
 * Límites operativos configurables por organización.
 */
export interface OrganizationLimits {
  /** Presupuesto máximo mensual en centavos de USD */
  readonly budgetLimitCents: number;

  /** Cantidad máxima de tareas por día */
  readonly tasksPerDay: number;

  /** Cantidad máxima de ejecuciones concurrentes */
  readonly concurrentRuns: number;

  /** Tokens máximos por día (suma de prompt + completion) */
  readonly maxTokensPerDay: number;

  /** Cantidad máxima de repositorios autorizados */
  readonly maxRepositories: number;

  /** Cantidad máxima de miembros */
  readonly maxMembers: number;
}

/**
 * Configuración de la organización.
 * Ajustes que gobiernan el comportamiento de la plataforma para esta org.
 */
export interface OrganizationSettings {
  /** Clasificación de datos por defecto para nuevo contenido */
  readonly defaultDataClassification: DataClassification;

  /** Si se requiere aprobación humana para tareas que modifican código */
  readonly requireApprovalForCodeChanges: boolean;

  /** Si se permite el uso de modelos de terceros no auditados */
  readonly allowUntrustedModels: boolean;

  /** Tiempo máximo de ejecución de tarea en segundos */
  readonly maxTaskExecutionSeconds: number;

  /** Si se permite que los agentes creen PRs automáticamente */
  readonly allowAutoPullRequests: boolean;

  /** Zona horaria IANA para timestamps y scheduling */
  readonly timezone: string;
}

/**
 * Entidad raíz: Organización.
 * Representa un tenant aislado en la plataforma.
 */
export interface Organization {
  readonly id: OrgId;

  /** Nombre visible de la organización */
  readonly name: string;

  /** Slug único usado en URLs e identificadores */
  readonly slug: string;

  /** Plan contratado (ej: "free", "starter", "business", "enterprise") */
  readonly plan: string;

  /** Límites operativos según el plan */
  readonly limits: OrganizationLimits;

  /** Configuración de comportamiento */
  readonly settings: OrganizationSettings;

  /** Timestamp de creación */
  readonly createdAt: string;

  /** Timestamp de última actualización */
  readonly updatedAt: string;
}
