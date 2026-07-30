import type { GitHostingProvider, OrgId, ProjectId, RepoId } from "@inverai/contracts";

/**
 * Entidad: Repositorio.
 * Representa un repositorio Git autorizado para ser modificado por la plataforma.
 * Soporta GitHub y Forgejo como plataformas de hosting.
 */
export interface Repository {
  readonly id: RepoId;

  /** Proyecto al que pertenece */
  readonly projectId: ProjectId;

  /** Organización propietaria (denormalizada para RLS) */
  readonly orgId: OrgId;

  /** ID del repositorio en la plataforma remota */
  readonly githubId: number;

  /** Nombre completo owner/repo (ej: "inverai/platform") */
  readonly fullName: string;

  /** URL completa del repositorio */
  readonly url: string;

  /** Si la plataforma está autorizada a modificar este repositorio */
  readonly isAuthorized: boolean;

  /** Plataforma de hosting: "github" | "forgejo" */
  readonly platform: GitHostingProvider;

  /** Branch por defecto (main, master, etc.) */
  readonly defaultBranch: string;

  /** Branch protection status — si las reglas de protección están activas */
  readonly branchProtectionEnabled: boolean;

  /** Si el repositorio tiene CODEOWNERS configurado */
  readonly hasCodeowners: boolean;

  /** Último commit conocido indexado por codebase-memory-mcp */
  readonly lastIndexedCommit?: string;

  /** Timestamp de creación del registro */
  readonly createdAt: string;
}
