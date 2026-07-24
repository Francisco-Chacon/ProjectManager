import type { OrgId, ProjectId, UserId } from "@inverai/contracts";
import type { RequirementState } from "../state-machines/requirement.state.js";

/**
 * Nivel de prioridad de un requerimiento.
 */
export type Priority = "low" | "medium" | "high" | "critical";

/**
 * Nivel de impacto estimado del requerimiento.
 */
export type ImpactLevel = "low" | "medium" | "high";

/**
 * Criterio de aceptación individual.
 * Define una condición que debe cumplirse para que el requerimiento se considere completo.
 */
export interface AcceptanceCriterion {
  /** Descripción de la condición */
  readonly description: string;

  /** Si este criterio ya fue verificado */
  readonly verified: boolean;

  /** Evidencia o nota de verificación */
  readonly verificationNote?: string;
}

/**
 * Entidad: Requerimiento.
 * Resultado de formalizar una solicitud informal de la conversación.
 * Es el contrato entre el usuario y la plataforma sobre QUÉ se debe hacer.
 */
export interface Requirement {
  readonly id: string;

  /** Organización propietaria */
  readonly orgId: OrgId;

  /** Proyecto asociado */
  readonly projectId: ProjectId;

  /** Conversación de origen (puede ser null si es creación manual) */
  readonly conversationId: string | null;

  /** Título descriptivo */
  readonly title: string;

  /** Descripción detallada del requerimiento */
  readonly description: string;

  /** Alcance del cambio (archivos, módulos, servicios afectados) */
  readonly scope: string;

  /** Criterios de aceptación verificables */
  readonly acceptanceCriteria: AcceptanceCriterion[];

  /** Prioridad del requerimiento */
  readonly priority: Priority;

  /** Impacto estimado (bajo, medio, alto) */
  readonly impact: ImpactLevel;

  /** Estado actual en la máquina de estados */
  readonly status: RequirementState;

  /** Issue vinculado en GitHub (issue number o URL) */
  readonly linkedIssue?: string;

  /** Usuario que creó el requerimiento */
  readonly createdBy: UserId;

  /** Usuario asignado para implementación */
  readonly assignedTo?: UserId;

  /** Usuario que aprobó el requerimiento */
  readonly approvedBy?: UserId;

  /** Timestamp de aprobación */
  readonly approvedAt?: string;

  /** Versión del requerimiento (incrementa en cada cambio) */
  readonly version: number;

  /** Timestamp de creación */
  readonly createdAt: string;

  /** Timestamp de última modificación */
  readonly updatedAt: string;
}
