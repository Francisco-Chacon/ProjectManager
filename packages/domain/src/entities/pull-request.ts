import type { RepoId, RunId, TaskId } from "@inverai/contracts";

/**
 * Estados posibles de un Pull Request generado por la plataforma.
 */
export type PullRequestStatus = "open" | "merged" | "closed";

/**
 * Estado de los checks de CI sobre el PR.
 */
export type ChecksStatus = "pending" | "passing" | "failing" | "unknown";

/**
 * Archivo modificado en el PR.
 */
export interface PullRequestFile {
  /** Ruta relativa del archivo */
  readonly path: string;

  /** Tipo de cambio: added, modified, removed, renamed */
  readonly changeType: "added" | "modified" | "removed" | "renamed";

  /** Líneas agregadas */
  readonly additions: number;

  /** Líneas eliminadas */
  readonly deletions: number;

  /** Ruta anterior si fue renombrado */
  readonly previousPath?: string;
}

/**
 * Entidad: PullRequest.
 * Representa un PR generado por la plataforma en GitHub.
 * Es el entregable final de una tarea exitosa.
 */
export interface PullRequest {
  readonly id: string;

  /** Tarea que originó este PR */
  readonly taskId: TaskId;

  /** Ejecución específica que generó este PR */
  readonly runId: RunId;

  /** Repositorio destino */
  readonly repoId: RepoId;

  /** Número de PR en GitHub */
  readonly githubPrNumber: number;

  /** Título del PR */
  readonly title: string;

  /** Descripción / cuerpo del PR */
  readonly body: string;

  /** Branch de origen (la rama de trabajo) */
  readonly branch: string;

  /** Branch destino (main, master, etc.) */
  readonly baseBranch: string;

  /** Archivos modificados */
  readonly files: PullRequestFile[];

  /** Estado de los checks de CI */
  readonly checksStatus: ChecksStatus;

  /** Estado del PR */
  readonly status: PullRequestStatus;

  /** URL completa al PR en GitHub */
  readonly url: string;

  /** Timestamp de creación */
  readonly createdAt: string;

  /** Timestamp de actualización */
  readonly updatedAt: string;
}
