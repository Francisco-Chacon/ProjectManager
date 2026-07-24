import { SystemRole } from "@inverai/contracts";

/**
 * Roles RBAC del sistema.
 * Heredan orden jerárquico: Cliente < Analista < Desarrollador < Revisor < Administrador.
 * AgenteIA es un rol funcional sin jerarquía humana directa.
 */
export const Role = {
  Cliente: SystemRole.Cliente,
  Analista: SystemRole.Analista,
  Desarrollador: SystemRole.Desarrollador,
  Revisor: SystemRole.Revisor,
  Administrador: SystemRole.Administrador,
  AgenteIA: SystemRole.AgenteIA,
} as const;

export type Role = (typeof Role)[keyof typeof Role];

/** Lista de todos los roles para iteración y validación */
export const ALL_ROLES: Role[] = Object.values(Role);
