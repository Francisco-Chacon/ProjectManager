// ---------------------------------------------------------------------------
// InverAI — SandboxPort
// Abstraction for sandbox container management (Docker, gVisor, Firecracker).
// ---------------------------------------------------------------------------

import type { CorrelationId, ISODateTime, OrgId, ProjectId, TaskId, RunId, WorktreeId, Result } from "./common.types";

// ---- Sandbox limits ----

/** Límites de recursos de un sandbox */
export interface SandboxLimits {
  /** Máximo de CPUs (en cores) */
  readonly maxCpuCores: number;
  /** Máximo de memoria en MB */
  readonly maxMemoryMb: number;
  /** Máximo de espacio en disco en MB */
  readonly maxDiskMb: number;
  /** Máximo de procesos simultáneos */
  readonly maxProcesses: number;
  /** Tiempo máximo de ejecución en segundos */
  readonly maxTimeoutSeconds: number;
  /** Máximo de archivos que se pueden modificar */
  readonly maxFilesToModify: number;
  /** Máximo de líneas que se pueden modificar */
  readonly maxLinesToModify: number;
}

// ---- Sandbox config ----

/** Configuración de creación de un sandbox */
export interface SandboxConfig {
  /** ID de la tarea */
  readonly taskId: TaskId;
  /** ID de la ejecución */
  readonly runId: RunId;
  /** ID de la organización */
  readonly organizationId: OrgId;
  /** ID del proyecto */
  readonly projectId: ProjectId;
  /** ID del worktree asociado */
  readonly worktreeId: WorktreeId;
  /** Imagen Docker a utilizar */
  readonly image: string;
  /** Comandos permitidos dentro del sandbox (allowlist) */
  readonly allowedCommands: string[];
  /** Destinos de red permitidos (allowlist) */
  readonly allowedNetworkDestinations: string[];
  /** Variables de entorno (nunca secretos) */
  readonly environmentVariables: Record<string, string>;
  /** Path del workspace a montar (solo lectura excepto el workspace) */
  readonly workspacePath: string;
  /** Límites de recursos */
  readonly limits: SandboxLimits;
  /** Si la red está habilitada (por defecto: false) */
  readonly networkEnabled: boolean;
  /** Usuario dentro del contenedor (por defecto: no root) */
  readonly containerUser: string;
}

// ---- Sandbox instance ----

/** Estado de un sandbox */
export type SandboxStatus =
  | "creating"
  | "running"
  | "idle"
  | "destroying"
  | "destroyed"
  | "failed"
  | "timed_out";

/** Instancia de sandbox activa */
export interface SandboxInstance {
  /** ID único del sandbox */
  readonly id: string;
  /** ID del contenedor Docker */
  readonly containerId: string;
  /** Estado actual */
  readonly status: SandboxStatus;
  /** Configuración con la que fue creado */
  readonly config: SandboxConfig;
  /** Timestamp de creación */
  readonly createdAt: ISODateTime;
  /** Timestamp de inicio de ejecución */
  readonly startedAt?: ISODateTime;
  /** Timestamp de destrucción */
  readonly destroyedAt?: ISODateTime;
  /** Cantidad de archivos modificados hasta el momento */
  readonly filesModified: number;
  /** Cantidad de líneas modificadas hasta el momento */
  readonly linesModified: number;
  /** Uso actual de CPU */
  readonly cpuUsagePercent?: number;
  /** Uso actual de memoria en MB */
  readonly memoryUsageMb?: number;
}

// ---- Command result ----

/** Resultado de la ejecución de un comando en el sandbox */
export interface CommandResult {
  /** Código de salida */
  readonly exitCode: number;
  /** Salida estándar (stdout) */
  readonly stdout: string;
  /** Salida estándar de error (stderr) */
  readonly stderr: string;
  /** Tiempo de ejecución en ms */
  readonly executionTimeMs: number;
  /** Timestamp de inicio */
  readonly startedAt: ISODateTime;
  /** Timestamp de finalización */
  readonly completedAt: ISODateTime;
  /** Si el comando fue cancelado por timeout */
  readonly wasTimedOut: boolean;
}

// ---- Port ----

/**
 * Puerto de abstracción para gestión de sandboxes.
 *
 * Implementación inicial: contenedores Docker efímeros.
 *
 * Configuración mínima de seguridad:
 * - usuario no root
 * - sin modo privilegiado
 * - eliminación de capabilities
 * - filesystem de solo lectura salvo el workspace
 * - red deshabilitada por defecto
 * - allowlist de destinos de red
 * - allowlist de comandos
 * - límite de CPU
 * - límite de memoria
 * - límite de disco
 * - límite de procesos
 * - tiempo máximo de ejecución
 * - máximo de archivos modificados
 * - máximo de líneas modificadas
 * - destrucción al finalizar
 * - eliminación de credenciales, tokens y archivos temporales al finalizar o fallar
 *
 * NO montar el socket Docker del host dentro del sandbox.
 * Evaluar gVisor, Kata Containers o Firecracker antes de ampliar el piloto.
 */
export interface SandboxPort {
  /**
   * Crea un nuevo sandbox efímero.
   *
   * @param config - Configuración completa del sandbox.
   * @param correlationId - ID de correlación.
   * @returns Instancia de sandbox creada.
   */
  createSandbox(
    config: SandboxConfig,
    correlationId: CorrelationId,
  ): Promise<Result<SandboxInstance>>;

  /**
   * Destruye un sandbox, eliminando todos sus recursos.
   * Elimina credenciales, tokens y archivos temporales.
   *
   * @param sandboxId - ID del sandbox a destruir.
   * @param correlationId - ID de correlación.
   */
  destroySandbox(
    sandboxId: string,
    correlationId: CorrelationId,
  ): Promise<Result<void>>;

  /**
   * Ejecuta un comando dentro del sandbox.
   * Solo comandos en la allowlist son permitidos.
   *
   * @param sandboxId - ID del sandbox.
   * @param command - Comando a ejecutar (debe estar en la allowlist).
   * @param args - Argumentos del comando.
   * @param workdir - Directorio de trabajo dentro del sandbox.
   * @param timeoutMs - Timeout específico para este comando.
   * @param correlationId - ID de correlación.
   * @returns Resultado de la ejecución del comando.
   */
  executeCommand(
    sandboxId: string,
    command: string,
    args: string[],
    workdir: string,
    timeoutMs: number,
    correlationId: CorrelationId,
  ): Promise<Result<CommandResult>>;

  /**
   * Obtiene el estado actual de un sandbox.
   *
   * @param sandboxId - ID del sandbox.
   * @param correlationId - ID de correlación.
   * @returns Estado del sandbox con métricas de uso.
   */
  getSandboxStatus(
    sandboxId: string,
    correlationId: CorrelationId,
  ): Promise<Result<SandboxInstance>>;

  /**
   * Detiene la ejecución de un sandbox sin destruirlo.
   *
   * @param sandboxId - ID del sandbox.
   * @param correlationId - ID de correlación.
   */
  stopSandbox(
    sandboxId: string,
    correlationId: CorrelationId,
  ): Promise<Result<void>>;

  /**
   * Lista sandboxes activos para una organización.
   *
   * @param organizationId - Organización.
   * @param correlationId - ID de correlación.
   * @returns Lista de sandboxes activos.
   */
  listActiveSandboxes(
    organizationId: OrgId,
    correlationId: CorrelationId,
  ): Promise<Result<SandboxInstance[]>>;

  /**
   * Destruye todos los sandboxes activos de una organización.
   * Usado en emergencias o shutdown.
   *
   * @param organizationId - Organización.
   * @param correlationId - ID de correlación.
   * @returns Cantidad de sandboxes destruidos.
   */
  destroyAllSandboxes(
    organizationId: OrgId,
    correlationId: CorrelationId,
  ): Promise<Result<number>>;
}
