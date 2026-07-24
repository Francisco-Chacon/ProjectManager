/**
 * Estado de un componente externo en el registro de supply chain.
 */
export type ComponentStatus =
  | "pending"
  | "reviewing"
  | "approved"
  | "rejected"
  | "archived";

/**
 * Estado de vulnerabilidades conocidas del componente.
 */
export type VulnerabilityStatus =
  | "clean"
  | "low"
  | "medium"
  | "high"
  | "critical"
  | "unknown";

/**
 * Entidad: Componente.
 * Registro de supply chain para cada dependencia externa, imagen,
 * biblioteca o herramienta utilizada por la plataforma.
 *
 * Requerido por la política de seguridad (sección 16 del documento).
 */
export interface Component {
  readonly id: string;

  /** Nombre del componente (ej: "next", "prisma", "redis") */
  readonly name: string;

  /** URL del repositorio fuente */
  readonly repoUrl: string;

  /** Licencia del componente (ej: "MIT", "Apache-2.0") */
  readonly license: string;

  /** Versión instalada o commit utilizado */
  readonly versionOrCommit: string;

  /** Hash o digest de verificación (para imágenes) */
  readonly hash?: string;

  /** Responsable de mantener este componente actualizado */
  readonly maintainer: string;

  /** Estado de revisión */
  readonly status: ComponentStatus;

  /** Fecha de la última revisión de seguridad */
  readonly reviewDate?: string;

  /** Estado de vulnerabilidades conocidas */
  readonly vulnerabilityStatus: VulnerabilityStatus;

  /** Mecanismo de actualización (dependabot, manual, etc.) */
  readonly updateMechanism: string;

  /** Estrategia de rollback documentada */
  readonly rollbackStrategy: string;

  /** Timestamp de registro */
  readonly createdAt: string;

  /** Timestamp de última actualización */
  readonly updatedAt: string;
}
