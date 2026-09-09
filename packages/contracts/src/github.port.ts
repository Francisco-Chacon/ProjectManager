// ---------------------------------------------------------------------------
// InverAI — GitHostingPort
// Provider-agnostic abstraction for Git hosting platforms.
// Supported: GitHub (Octokit/GitHub App), Forgejo (REST API/PAT).
// ---------------------------------------------------------------------------

import type {
  CorrelationId,
  ISODateTime,
  Result,
} from "./common.types";

// ---- Branch ----

/** Información de una rama */
export interface BranchInfo {
  readonly name: string;
  readonly sha: string;
  /** Rama de la cual se deriva */
  readonly baseRef: string;
  /** Si es la rama por defecto del repositorio */
  readonly isDefault: boolean;
  /** Si está protegida */
  readonly isProtected: boolean;
}

// ---- Commit ----

/** Información de un autor de commit */
export interface CommitAuthor {
  readonly name: string;
  readonly email: string;
}

/** Información de un commit */
export interface CommitInfo {
  readonly sha: string;
  readonly message: string;
  readonly author: CommitAuthor;
  /** Rama donde se aplicó el commit */
  readonly branch: string;
  readonly createdAt: ISODateTime;
  /** Archivos modificados */
  readonly files: string[];
  /** Líneas añadidas */
  readonly additions: number;
  /** Líneas eliminadas */
  readonly deletions: number;
}

// ---- Pull Request ----

/** Estado de un pull request */
export type PullRequestStatus = "open" | "closed" | "merged" | "draft";

/** Información de un pull request */
export interface PullRequestInfo {
  readonly id: number;
  readonly number: number;
  readonly title: string;
  readonly body: string;
  readonly status: PullRequestStatus;
  readonly sourceBranch: string;
  readonly targetBranch: string;
  readonly author: CommitAuthor;
  readonly createdAt: ISODateTime;
  readonly updatedAt: ISODateTime;
  readonly mergedAt?: ISODateTime;
  readonly reviewers: string[];
  readonly labels: string[];
  /** URL del PR en GitHub */
  readonly htmlUrl: string;
  /** Si todos los checks requeridos pasaron */
  readonly checksPassed: boolean;
  /** Si tiene al menos una revisión aprobatoria */
  readonly hasApproval: boolean;
  /** Si puede mergearse sin conflictos */
  readonly isMergeable: boolean;
}

/** Opciones para creación de un pull request */
export interface CreatePullRequestOptions {
  readonly title: string;
  readonly body: string;
  readonly sourceBranch: string;
  /** Rama destino (por defecto: la rama por defecto del repo) */
  readonly targetBranch?: string;
  /** Si se crea como draft */
  readonly draft?: boolean;
  /** Revisores sugeridos (usernames) */
  readonly reviewers?: string[];
  /** Labels a aplicar */
  readonly labels?: string[];
}

// ---- Issue ----

/** Estado de un issue */
export type IssueStatus = "open" | "closed";

/** Información de un issue */
export interface IssueInfo {
  readonly id: number;
  readonly number: number;
  readonly title: string;
  readonly body: string;
  readonly status: IssueStatus;
  readonly author: CommitAuthor;
  readonly createdAt: ISODateTime;
  readonly updatedAt: ISODateTime;
  readonly closedAt?: ISODateTime;
  readonly labels: string[];
  readonly assignees: string[];
  readonly htmlUrl: string;
}

/** Opciones para creación de un issue */
export interface CreateIssueOptions {
  readonly title: string;
  readonly body: string;
  readonly labels?: string[];
  readonly assignees?: string[];
}

// ---- Comment ----

/** Información de un comentario en PR o issue */
export interface CommentInfo {
  readonly id: number;
  readonly body: string;
  readonly author: CommitAuthor;
  readonly createdAt: ISODateTime;
  readonly updatedAt: ISODateTime;
}

// ---- Checks ----

/** Estado de un check individual */
export type CheckConclusion =
  | "success"
  | "failure"
  | "neutral"
  | "cancelled"
  | "skipped"
  | "timed_out"
  | "action_required";

/** Información de un check run */
export interface CheckRunInfo {
  readonly id: number;
  readonly name: string;
  readonly status: "queued" | "in_progress" | "completed";
  readonly conclusion: CheckConclusion | null;
  readonly htmlUrl: string;
  readonly startedAt?: ISODateTime;
  readonly completedAt?: ISODateTime;
}

/** Resultado agregado de checks de un PR */
export interface ChecksStatus {
  readonly totalChecks: number;
  readonly passedChecks: number;
  readonly failedChecks: number;
  readonly pendingChecks: number;
  readonly runs: CheckRunInfo[];
}

// ---- Repository operations ----

/** Credenciales temporales para clonar un repositorio */
export interface CloneCredentials {
  /** Token de acceso temporal de solo lectura */
  readonly token: string;
  /** URL de clonado con el token embebido */
  readonly cloneUrl: string;
  /** Fecha de expiración del token */
  readonly expiresAt: ISODateTime;
}

/** Opciones para clonar un repositorio */
export interface CloneOptions {
  /** Rama o tag a clonar */
  readonly ref?: string;
  /** Profundidad del clonado superficial (shallow clone) */
  readonly depth?: number;
  /** Si debe clonar submodules */
  readonly includeSubmodules?: boolean;
}

// ---- Port ----

/**
 * Puerto de abstracción para plataformas de hosting Git.
 *
 * Implementaciones disponibles:
 * - **GitHubAdapter** — GitHub via Octokit (GitHub App o PAT).
 * - **ForgejoAdapter** — Forgejo via REST API (PAT o token de aplicación).
 *
 * Capacidades:
 * - Leer repositorios autorizados
 * - Leer contenido y metadatos
 * - Crear ramas de trabajo
 * - Crear commits ÚNICAMENTE en ramas de trabajo
 * - Leer y crear issues
 * - Leer y crear pull requests
 * - Crear comentarios
 * - Consultar checks
 *
 * Permisos PROHIBIDOS en cualquier plataforma:
 * - Administrar repositorios
 * - Administrar miembros
 * - Administrar secretos
 * - Modificar reglas de protección
 * - Hacer merge
 * - Hacer push directo a ramas protegidas
 *
 * Los tokens deben ser temporales y emitidos solo con tarea autorizada.
 *
 * El adaptador concreto se selecciona según el campo `platform` del repositorio
 * ("github" → GitHubAdapter, "forgejo" → ForgejoAdapter).
 */
export interface GitHostingPort {
  /**
   * Crea una rama de trabajo a partir de una rama base.
   *
   * @param owner - Dueño del repositorio (org o usuario).
   * @param repo - Nombre del repositorio.
   * @param branch - Nombre de la nueva rama.
   * @param baseSha - SHA del commit desde el cual crear la rama.
   * @param correlationId - ID de correlación para trazabilidad.
   * @returns Información de la rama creada.
   */
  createBranch(
    owner: string,
    repo: string,
    branch: string,
    baseSha: string,
    correlationId: CorrelationId,
  ): Promise<Result<BranchInfo>>;

  /**
   * Crea un commit en una rama de trabajo.
   * SOLO en ramas de trabajo, NUNCA en ramas protegidas.
   *
   * @param owner - Dueño del repositorio.
   * @param repo - Nombre del repositorio.
   * @param branch - Rama donde aplicar el commit.
   * @param message - Mensaje del commit.
   * @param files - Archivos a incluir (path -> contenido).
   * @param author - Autor del commit (identidad del agente).
   * @param correlationId - ID de correlación para trazabilidad.
   * @returns Información del commit creado.
   */
  createCommit(
    owner: string,
    repo: string,
    branch: string,
    message: string,
    files: ReadonlyMap<string, string>,
    author: CommitAuthor,
    correlationId: CorrelationId,
  ): Promise<Result<CommitInfo>>;

  /**
   * Crea un pull request desde una rama de trabajo hacia la rama base.
   *
   * @param owner - Dueño del repositorio.
   * @param repo - Nombre del repositorio.
   * @param options - Opciones del PR (título, ramas, revisores, etc.).
   * @param correlationId - ID de correlación para trazabilidad.
   * @returns Información del PR creado.
   */
  createPullRequest(
    owner: string,
    repo: string,
    options: CreatePullRequestOptions,
    correlationId: CorrelationId,
  ): Promise<Result<PullRequestInfo>>;

  /**
   * Obtiene información de un pull request existente.
   *
   * @param owner - Dueño del repositorio.
   * @param repo - Nombre del repositorio.
   * @param prNumber - Número del PR.
   * @param correlationId - ID de correlación para trazabilidad.
   * @returns Información del PR.
   */
  getPullRequest(
    owner: string,
    repo: string,
    prNumber: number,
    correlationId: CorrelationId,
  ): Promise<Result<PullRequestInfo>>;

  /**
   * Crea un issue en el repositorio.
   *
   * @param owner - Dueño del repositorio.
   * @param repo - Nombre del repositorio.
   * @param options - Opciones del issue (título, body, labels, etc.).
   * @param correlationId - ID de correlación para trazabilidad.
   * @returns Información del issue creado.
   */
  createIssue(
    owner: string,
    repo: string,
    options: CreateIssueOptions,
    correlationId: CorrelationId,
  ): Promise<Result<IssueInfo>>;

  /**
   * Obtiene información de un issue existente.
   *
   * @param owner - Dueño del repositorio.
   * @param repo - Nombre del repositorio.
   * @param issueNumber - Número del issue.
   * @param correlationId - ID de correlación para trazabilidad.
   * @returns Información del issue.
   */
  getIssue(
    owner: string,
    repo: string,
    issueNumber: number,
    correlationId: CorrelationId,
  ): Promise<Result<IssueInfo>>;

  /**
   * Busca issues en el repositorio (título, número o cuerpo).
   *
   * @param owner - Dueño del repositorio.
   * @param repo - Nombre del repositorio.
   * @param query - Texto de búsqueda (opcional; si se omite, devuelve los recientes).
   * @param correlationId - ID de correlación para trazabilidad.
   * @returns Lista de issues encontrados.
   */
  searchIssues(
    owner: string,
    repo: string,
    query: string | undefined,
    correlationId: CorrelationId,
  ): Promise<Result<IssueInfo[]>>;

  /**
   * Agrega un comentario en un pull request o issue.
   *
   * @param owner - Dueño del repositorio.
   * @param repo - Nombre del repositorio.
   * @param prNumber - Número del PR o issue.
   * @param body - Cuerpo del comentario.
   * @param correlationId - ID de correlación para trazabilidad.
   * @returns Información del comentario creado.
   */
  createComment(
    owner: string,
    repo: string,
    prNumber: number,
    body: string,
    correlationId: CorrelationId,
  ): Promise<Result<CommentInfo>>;

  /**
   * Obtiene el estado agregado de los checks de un pull request.
   *
   * @param owner - Dueño del repositorio.
   * @param repo - Nombre del repositorio.
   * @param prNumber - Número del PR.
   * @param correlationId - ID de correlación para trazabilidad.
   * @returns Estado de checks (pasados, fallidos, pendientes).
   */
  getChecksStatus(
    owner: string,
    repo: string,
    prNumber: number,
    correlationId: CorrelationId,
  ): Promise<Result<ChecksStatus>>;

  /**
   * Obtiene credenciales temporales para clonar un repositorio.
   * El token es de corta duración y alcance limitado.
   *
   * @param owner - Dueño del repositorio.
   * @param repo - Nombre del repositorio.
   * @param options - Opciones de clonado (ref, profundidad).
   * @param correlationId - ID de correlación para trazabilidad.
   * @returns Credenciales temporales con token y URL de clonado.
   */
  cloneRepository(
    owner: string,
    repo: string,
    options: CloneOptions,
    correlationId: CorrelationId,
  ): Promise<Result<CloneCredentials>>;

  /**
   * Lista las ramas de un repositorio.
   *
   * @param owner - Dueño del repositorio.
   * @param repo - Nombre del repositorio.
   * @param correlationId - ID de correlación.
   * @returns Lista de ramas con nombre, SHA, estado de protección.
   */
  listBranches(
    owner: string,
    repo: string,
    correlationId: CorrelationId,
  ): Promise<Result<BranchInfo[]>>;

  /**
   * Obtiene el SHA del commit más reciente de una rama.
   *
   * @param owner - Dueño del repositorio.
   * @param repo - Nombre del repositorio.
   * @param branch - Nombre de la rama (ej. "main", "master").
   * @param correlationId - ID de correlación.
   * @returns SHA del commit en la punta de la rama.
   */
  getBranchSha(
    owner: string,
    repo: string,
    branch: string,
    correlationId: CorrelationId,
  ): Promise<Result<string>>;
}

// ---------------------------------------------------------------------------
// Backward-compatible aliases (deprecated — prefer GitHostingPort)
// ---------------------------------------------------------------------------

/** @deprecated Use GitHostingPort instead. GitHostingPort is provider-agnostic. */
export type GitHubPort = GitHostingPort;

/** Supported Git hosting providers (extensible — agregar proveedores no requiere cambiar este tipo) */
export type GitHostingProvider = string;
