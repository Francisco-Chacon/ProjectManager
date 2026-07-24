import type { OrgId, UserId } from "@inverai/contracts";
import type { Role } from "../enums/role.enum.js";

/**
 * Permiso efectivo dinámico evaluado por el motor ABAC.
 * El frontend consulta estos permisos; nunca los asume.
 */
export interface EffectivePermission {
  /** Acción permitida (ej: "task:create", "repo:read") */
  readonly action: string;

  /** Alcance — organización, proyecto, repositorio o ambiente específico */
  readonly scope: string;

  /** ID del recurso sobre el que aplica */
  readonly resourceId: string;

  /** Si el permiso está concedido o denegado */
  readonly granted: boolean;
}

/**
 * Entidad: Usuario.
 * Representa un miembro de una organización con roles y permisos dinámicos.
 */
export interface User {
  readonly id: UserId;

  /** Organización a la que pertenece */
  readonly orgId: OrgId;

  /** Email del usuario (provisto por Supabase Auth) */
  readonly email: string;

  /** Nombre visible */
  readonly displayName: string;

  /** URL del avatar */
  readonly avatarUrl?: string;

  /** Roles asignados — fuente para RBAC */
  readonly roles: Role[];

  /** Permisos efectivos dinámicos — calculados por el motor ABAC */
  readonly permissions: EffectivePermission[];

  /** Si el usuario está activo en la organización */
  readonly isActive: boolean;

  /** Timestamp de último acceso */
  readonly lastLoginAt?: string;

  /** Timestamp de creación */
  readonly createdAt: string;
}
