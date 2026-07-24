/**
 * Lista blanca de destinos de red permitidos dentro del sandbox.
 * Cada entrada puede ser un dominio, IP o rango CIDR.
 */
export type NetworkAllowlistEntry = string;

/**
 * Límites de recursos aplicados a un sandbox de ejecución.
 * Estos valores son impuestos por el sandbox-manager antes
 * de iniciar cualquier contenedor de trabajo.
 */
export interface SandboxLimits {
  /** CPUs virtuales asignadas (ej: 0.5, 1.0, 2.0) */
  readonly cpu: number;

  /** Memoria RAM máxima en megabytes */
  readonly memoryMb: number;

  /** Espacio en disco máximo en megabytes */
  readonly diskMb: number;

  /** Cantidad máxima de procesos simultáneos */
  readonly processes: number;

  /** Tiempo máximo de ejecución en segundos */
  readonly timeoutSeconds: number;

  /** Cantidad máxima de archivos que se pueden modificar */
  readonly maxFiles: number;

  /** Cantidad máxima de líneas que se pueden modificar en total */
  readonly maxLines: number;

  /** Destinos de red permitidos (vacío = sin red) */
  readonly networkAllowlist: NetworkAllowlistEntry[];

  /** Si el filesystem del workspace es de solo lectura */
  readonly readOnlyRootfs: boolean;

  /** Si se ejecuta como usuario no-root */
  readonly runAsNonRoot: boolean;
}

/** Límites por defecto seguros para ejecuciones estándar */
export const DEFAULT_SANDBOX_LIMITS: SandboxLimits = {
  cpu: 1.0,
  memoryMb: 2048,
  diskMb: 10240,
  processes: 64,
  timeoutSeconds: 1800,
  maxFiles: 500,
  maxLines: 10000,
  networkAllowlist: [],
  readOnlyRootfs: false,
  runAsNonRoot: true,
};

/** Límites restrictivos para contenido no confiable o de alto riesgo */
export const RESTRICTED_SANDBOX_LIMITS: SandboxLimits = {
  cpu: 0.5,
  memoryMb: 512,
  diskMb: 2048,
  processes: 16,
  timeoutSeconds: 600,
  maxFiles: 100,
  maxLines: 2000,
  networkAllowlist: [],
  readOnlyRootfs: true,
  runAsNonRoot: true,
};
