import type {
  CorrelationId,
  OrgId,
  ProjectId,
  RepoId,
  TaskId,
} from "@inverai/contracts";
import type { TaskState } from "../state-machines/task.state.js";
import type { SandboxLimits } from "../value-objects/sandbox-limits.js";

/**
 * Tipo de tarea.
 * - modification: modifica un repositorio existente
 * - scaffolding: genera un proyecto nuevo desde cero
 */
export type TaskType = "modification" | "scaffolding";

/**
 * Plan de ejecución de una tarea.
 * Define los pasos y herramientas que el agente utilizará.
 */
export interface TaskPlan {
  /** Lista de pasos del plan */
  readonly steps: string[];

  /** Skills requeridas para esta tarea */
  readonly requiredSkills: string[];

  /** Herramientas requeridas (ej: ["read_file", "write_file", "bash"]) */
  readonly requiredTools: string[];

  /** Estimación de tokens esperados */
  readonly estimatedTokens: number;

  /** Estimación de costo en centavos */
  readonly estimatedCostCents: number;
}

/**
 * Configuración específica de ejecución de la tarea.
 */
export interface TaskConfig {
  /** Modelo de IA a utilizar para esta tarea */
  readonly model: string;

  /** Proveedor del modelo */
  readonly provider: string;

  /** Runtime de agente (opencode, hermes, pi) */
  readonly agentRuntime: string;

  /** Imagen Docker a utilizar para el sandbox */
  readonly sandboxImage: string;

  /** Límites del sandbox */
  readonly sandboxLimits: SandboxLimits;

  /** Versión de las skills a utilizar (commit o tag) */
  readonly skillsVersion: string;

  /** Timeout máximo en segundos */
  readonly timeoutSeconds: number;
}

/**
 * Entidad: Tarea.
 * Representa una unidad de trabajo que el agente debe ejecutar.
 * Es el contrato entre el requerimiento aprobado y la ejecución concreta.
 */
export interface Task {
  readonly id: TaskId;

  /** Organización propietaria */
  readonly orgId: OrgId;

  /** Proyecto asociado */
  readonly projectId: ProjectId;

  /** Repositorio sobre el que se trabaja */
  readonly repoId: RepoId;

  /** Requerimiento que originó esta tarea */
  readonly requirementId: string;

  /** Tipo de tarea */
  readonly type: TaskType;

  /** Estado actual en la máquina de estados */
  readonly status: TaskState;

  /** Branch de trabajo creado para esta tarea */
  readonly branch: string;

  /** Commit base desde el que se creó la rama */
  readonly baseCommit: string;

  /** Plan de ejecución */
  readonly plan: TaskPlan;

  /** Configuración de ejecución */
  readonly config: TaskConfig;

  /** Límites de la tarea (heredados de org + proyecto + overrides) */
  readonly limits: SandboxLimits;

  /** Correlation ID para trazabilidad distribuida */
  readonly correlationId: CorrelationId;

  /** Error reportado en caso de fallo */
  readonly error?: string;

  /** Timestamp de creación */
  readonly createdAt: string;

  /** Timestamp de última actualización de estado */
  readonly updatedAt: string;
}
