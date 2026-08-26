// ---------------------------------------------------------------------------
// InverAI — AgentRuntimePort
// Abstraction for agent execution runtimes (OpenCode, Hermes, Pi).
// ---------------------------------------------------------------------------

import type {
  CorrelationId,
  DataClassification,
  OrgId,
  ProjectId,
  RepoId,
  RunId,
  SessionId,
  TaskId,
  UserId,
  WorktreeId,
  Result,
} from "./common.types";

// ---- Agent and tool types ----

/** Estado operativo de un agente en ejecución */
export type AgentStatus =
  | "pending"
  | "initializing"
  | "running"
  | "waiting_for_approval"
  | "waiting_for_input"
  | "cancelling"
  | "cancelled"
  | "completed"
  | "failed"
  | "timed_out";

/** Evento de progreso del agente (paso, texto o herramienta) para streaming en vivo */
export interface AgentStepLog {
  /** Timestamp del evento */
  readonly t: number;
  /** Tipo de evento: "text", "tool-call", "tool-execution", "step-start", "step-finish", "error" */
  readonly type: string;
  /** Contenido legible del evento (texto del agente, nombre de herramienta, etc.) */
  readonly content: string;
}

/** Configuración de una herramienta disponible para el agente */
export interface AgentTool {
  readonly name: string;
  readonly description: string;
  /** Esquema JSON de parámetros de la herramienta */
  readonly parameters: Record<string, unknown>;
  /** Lista de comandos permitidos si la herramienta ejecuta código */
  readonly allowedCommands?: string[];
  /** Si la herramienta requiere aprobación humana antes de ejecutarse */
  readonly requiresApproval: boolean;
}

/** Permisos otorgados al agente durante la ejecución */
export interface AgentPermissions {
  /** Directorios a los que puede acceder el agente */
  readonly allowedPaths: string[];
  /** Comandos que puede ejecutar */
  readonly allowedCommands: string[];
  /** Destinos de red permitidos */
  readonly allowedNetworkDestinations: string[];
  /** Si puede modificar archivos */
  readonly canModifyFiles: boolean;
  /** Si puede ejecutar comandos */
  readonly canExecuteCommands: boolean;
  /** Si tiene acceso a red */
  readonly canAccessNetwork: boolean;
}

// ---- Skills ----

/** Skill aprobada y cargada en el runtime */
export interface AgentSkill {
  readonly id: string;
  readonly name: string;
  readonly version: string;
  readonly description: string;
  /** Hash del contenido de la skill para verificación de integridad */
  readonly contentHash: string;
  readonly tools: AgentTool[];
  readonly permissions: AgentPermissions;
}

// ---- Task context ----

/**
 * Contexto completo de una tarea a ejecutar por el agente.
 * Incluye toda la información necesaria para la ejecución aislada.
 */
export interface TaskContext {
  readonly taskId: TaskId;
  readonly runId: RunId;
  readonly correlationId: CorrelationId;
  readonly organizationId: OrgId;
  readonly projectId: ProjectId;
  readonly repositoryId: RepoId;
  readonly worktreeId: WorktreeId;
  readonly sessionId: SessionId;
  readonly userId: UserId;
  /** Descripción de la tarea en lenguaje natural */
  readonly description: string;
  /** Tipo de tarea: maintenance (modificación) | scaffolding (nuevo proyecto) */
  readonly taskType?: "maintenance" | "scaffolding" | "audit";
  /** Si se debe generar un plan de implementación antes de ejecutar */
  readonly generatePlan?: boolean;
  /** Requerimiento formal asociado (si existe) */
  readonly requirementId?: string;
  /** Skills autorizadas para esta tarea */
  readonly skills: AgentSkill[];
  /** Clasificación de datos del repositorio */
  readonly dataClassification: DataClassification;
  /** Rama de trabajo donde se aplicarán los cambios */
  readonly branch: string;
  /** Commit base desde el cual se trabaja */
  readonly baseCommit: string;
  /** Límite máximo de archivos a modificar */
  readonly maxFilesToModify?: number;
  /** Límite máximo de líneas a modificar */
  readonly maxLinesToModify?: number;
  /** Tiempo máximo de ejecución en segundos */
  readonly timeoutSeconds: number;
  /** Presupuesto máximo en centavos de USD */
  readonly maxBudgetInCents?: import("./common.types").CostInCents;
  /** Variables de entorno inyectadas (nunca secretos) */
  readonly environmentVariables?: Record<string, string>;
  /** Modelo de IA a utilizar (ej: openai/gpt-4o, poolside/laguna-s-2.1:free) */
  readonly model?: string;
  /** Proveedor del modelo (ej: openrouter, openai, anthropic, ollama) */
  readonly provider?: string;
  /** URL de clonado del repositorio con credenciales de corta duración */
  readonly repositoryUrl?: string;
}

// ---- Task result ----

/** Resultado de una operación en el sistema de archivos */
export interface FileOperation {
  readonly path: string;
  readonly operation: "created" | "modified" | "deleted" | "renamed";
  readonly content?: string;
  readonly linesAdded?: number;
  readonly linesRemoved?: number;
}

/** Resultado de una herramienta ejecutada por el agente */
export interface ToolExecution {
  readonly toolName: string;
  readonly startTime: number;
  readonly endTime: number;
  readonly success: boolean;
  readonly errorMessage?: string;
}

/** Resultado completo de ejecución de una tarea */
export interface TaskResult {
  readonly taskId: TaskId;
  readonly runId: RunId;
  readonly status: AgentStatus;
  /** Resumen en lenguaje natural de lo realizado */
  readonly summary: string;
  /** Archivos afectados y operaciones realizadas */
  readonly fileOperations: FileOperation[];
  /** Herramientas utilizadas y sus resultados */
  readonly toolExecutions: ToolExecution[];
  /** Rama donde se realizaron los cambios */
  readonly branch: string;
  /** Commit resultante (si se generó uno) */
  readonly commitSha?: string;
  /** ID del pull request creado (si aplica) */
  readonly pullRequestId?: string;
  /** Errores encontrados durante la ejecución */
  readonly errors: string[];
  /** Advertencias no bloqueantes */
  readonly warnings: string[];
  /** Tiempo total de ejecución en ms */
  readonly durationMs: number;
  /** Tokens consumidos */
  readonly totalTokensUsed: number;
  /** Tokens de entrada */
  readonly promptTokens?: number;
  /** Tokens de salida */
  readonly completionTokens?: number;
  /** Costo total en centavos de USD */
  readonly totalCostInCents: import("./common.types").CostInCents;
  /** Timestamp de inicio */
  readonly startedAt: import("./common.types").ISODateTime;
  /** Timestamp de finalización */
  readonly completedAt: import("./common.types").ISODateTime;
}

// ---- Runtime configuration ----

/**
 * Configuración del runtime del agente.
 * Incluye versión, imagen, herramientas globales, permisos y límites.
 */
export interface AgentRuntimeConfig {
  /** Nombre del runtime (opencode, hermes, pi) */
  readonly runtime: string;
  /** Versión o commit del runtime */
  readonly version: string;
  /** Hash de verificación de integridad */
  readonly hash: string;
  /** Imagen Docker a utilizar */
  readonly image: string;
  /** Herramientas globales disponibles */
  readonly tools: AgentTool[];
  /** Permisos globales de ejecución */
  readonly permissions: AgentPermissions;
  /** Límites de recursos */
  readonly limits: {
    readonly maxCpuCores: number;
    readonly maxMemoryMb: number;
    readonly maxDiskMb: number;
    readonly maxProcesses: number;
    readonly maxTimeoutSeconds: number;
  };
  /** Resultados de escaneo de seguridad */
  readonly securityScan?: {
    readonly passed: boolean;
    readonly vulnerabilities: string[];
    readonly scannedAt: import("./common.types").ISODateTime;
  };
}

// ---- Port ----

/**
 * Puerto de abstracción para la ejecución de agentes de IA.
 *
 * Permite utilizar OpenCode, Hermes, Pi u otros runtimes sin acoplar
 * los casos de uso del dominio a una implementación concreta.
 *
 * Antes de ejecutar, el adaptador debe validar:
 * - versión, commit, licencia, hash, imagen, herramientas,
 *   permisos, configuración, límites y resultados de seguridad.
 *
 * Hermes y Pi nunca deben escribir simultáneamente sobre el mismo worktree.
 */
export interface AgentRuntimePort {
  /**
   * Ejecuta una tarea en el runtime del agente.
   *
   * @param context - Contexto completo de la tarea.
   * @param config - Configuración del runtime a utilizar.
   * @returns Resultado de la ejecución con archivos, herramientas y métricas.
   */
  executeTask(
    context: TaskContext,
    config: AgentRuntimeConfig,
  ): Promise<Result<TaskResult>>;

  /**
   * Obtiene el estado actual de una ejecución en curso, incluyendo el log de
   * progreso (stepLog) para streaming en vivo.
   *
   * @param taskId - ID de la tarea.
   * @param runId - ID de la ejecución.
   * @param correlationId - ID de correlación.
   * @returns Estado actual del agente con su log de progreso.
   */
  getStatus(
    taskId: TaskId,
    runId: RunId,
    correlationId: CorrelationId,
  ): Promise<Result<{ status: AgentStatus; stepLog?: AgentStepLog[] }>>;

  /**
   * Obtiene el uso acumulado (tokens y costo) de una ejecución en curso.
   *
   * @param taskId - ID de la tarea.
   * @param runId - ID de la ejecución.
   * @param correlationId - ID de correlación.
   * @returns Uso acumulado en vivo (tokens y costo en centavos).
   */
  getUsage(
    taskId: TaskId,
    runId: RunId,
    correlationId: CorrelationId,
  ): Promise<Result<{ totalTokens: number; costInCents: number }>>;

  /**
   * Cancela una ejecución en curso.
   *
   * @param taskId - ID de la tarea.
   * @param runId - ID de la ejecución.
   * @param correlationId - ID de correlación.
   */
  cancelTask(
    taskId: TaskId,
    runId: RunId,
    correlationId: CorrelationId,
  ): Promise<Result<void>>;

  /**
   * Registra un runtime en el catálogo antes de poder utilizarlo.
   *
   * @param config - Configuración completa del runtime.
   */
  registerRuntime(
    config: AgentRuntimeConfig,
  ): Promise<Result<void>>;

  /**
   * Verifica que un runtime cumple los requisitos de seguridad y licencia.
   *
   * @param runtime - Nombre del runtime a verificar.
   * @param version - Versión o commit a verificar.
   * @returns true si pasa la verificación.
   */
  verifyRuntime(
    runtime: string,
    version: string,
  ): Promise<Result<boolean>>;
}
