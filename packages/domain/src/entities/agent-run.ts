import type { RunId, TaskId } from "@inverai/contracts";
import type { ModelInfo } from "../value-objects/model-info.js";
import type { TokenUsage } from "../value-objects/token-usage.js";
import type { Cost } from "../value-objects/cost.js";

/**
 * Tipo de agente runtime.
 */
export type AgentType = "opencode" | "hermes" | "pi";

/**
 * Estado de una ejecución de agente.
 */
export type AgentRunStatus =
  | "pending"
  | "preparing"
  | "running"
  | "completed"
  | "failed"
  | "cancelled";

/**
 * Artefacto generado durante una ejecución.
 * Puede ser un archivo, diff, log, screenshot, etc.
 */
export interface AgentRunArtifact {
  /** Tipo de artefacto */
  readonly type: string;

  /** Ruta relativa al workspace */
  readonly path: string;

  /** Tamaño en bytes */
  readonly size: number;

  /** Hash SHA-256 del contenido */
  readonly hash: string;

  /** Storage key donde se persistió */
  readonly storageKey?: string;
}

/**
 * Entidad: AgentRun.
 * Representa una ejecución concreta de un agente de IA dentro de una tarea.
 * Una tarea puede tener múltiples runs (por reintentos o continuaciones).
 */
export interface AgentRun {
  readonly id: string;

  /** Tarea padre */
  readonly taskId: TaskId;

  /** Identificador único de esta ejecución */
  readonly runId: RunId;

  /** Tipo de agente utilizado */
  readonly agentType: AgentType;

  /** Versión o commit del agente runtime */
  readonly agentVersion: string;

  /** Información del modelo utilizado */
  readonly model: ModelInfo;

  /** Skills activas durante esta ejecución */
  readonly skills: string[];

  /** Herramientas habilitadas para esta ejecución */
  readonly tools: string[];

  /** Consumo de tokens acumulado */
  readonly tokenUsage: TokenUsage;

  /** Costo acumulado de esta ejecución */
  readonly cost: Cost;

  /** Estado actual */
  readonly status: AgentRunStatus;

  /** Artefactos generados */
  readonly artifacts: AgentRunArtifact[];

  /** Error reportado en caso de fallo */
  readonly error?: string;

  /** Timestamp de inicio */
  readonly startedAt: string;

  /** Timestamp de finalización (éxito o fallo) */
  readonly finishedAt?: string;

  /** Timestamp de creación del registro */
  readonly createdAt: string;
}
