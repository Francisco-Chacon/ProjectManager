import type { OrgId, ProjectId, RepoId } from "@inverai/contracts";

/**
 * Entidad: Repositorio.
 * Representa un repositorio GitHub autorizado para ser modificado por la plataforma.
 */
export interface Repository {
  readonly id: RepoId;

  /** Proyecto al que pertenece */
  readonly projectId: ProjectId;

  /** Organización propietaria (denormalizada para RLS) */
  readonly orgId: OrgId;

  /** ID del repositorio en GitHub (node_id o databaseId) */
  readonly githubId: number;

  /** Nombre completo owner/repo (ej: "inverai/platform") */
  readonly fullName: string;

  /** URL completa del repositorio en GitHub */
  readonly url: string;

  /** Si la plataforma está autorizada a modificar este repositorio */
  readonly isAuthorized: boolean;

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
