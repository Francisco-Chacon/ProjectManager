import { SystemRole } from "@inverai/contracts";

// ---------------------------------------------------------------------------
// Permission constants — resource:action format
// Never expose internal implementation details in permission strings.
// ---------------------------------------------------------------------------

export const Permissions = {
  CONVERSATION_VIEW_OWN: "conversation:view:own",
  CONVERSATION_VIEW_ORG: "conversation:view:org",
  CONVERSATION_CREATE: "conversation:create",

  MESSAGE_CREATE: "message:create",

  REQUIREMENT_VIEW_OWN: "requirement:view:own",
  REQUIREMENT_VIEW_ORG: "requirement:view:org",
  REQUIREMENT_CREATE: "requirement:create",
  REQUIREMENT_EDIT: "requirement:edit",
  REQUIREMENT_REVIEW: "requirement:review",
  REQUIREMENT_APPROVE: "requirement:approve",

  ISSUE_LINK: "issue:link",
  ISSUE_VIEW: "issue:view",

  REPOSITORY_VIEW: "repository:view",
  REPOSITORY_SELECT: "repository:select",

  TASK_START: "task:start",
  TASK_EXECUTE: "task:execute",
  TASK_VIEW: "task:view",

  PR_VIEW: "pr:view",
  PR_CREATE: "pr:create",
  PR_COMMENT: "pr:comment",
  PR_APPROVE: "pr:approve",
  PR_REJECT: "pr:reject",

  USER_MANAGE: "user:manage",
  REPO_MANAGE: "repo:manage",
  PROVIDER_MANAGE: "provider:manage",
  SKILL_MANAGE: "skill:manage",
  AUDIT_VIEW: "audit:view",
  LIMITS_MANAGE: "limits:manage",
  SETTINGS_MANAGE: "settings:manage",

  BRANCH_CREATE: "branch:create",
  COMMIT_CREATE: "commit:create",

  MERGE_EXECUTE: "merge:execute",
  PUSH_MAIN: "push:main",
} as const;

export type Permission = (typeof Permissions)[keyof typeof Permissions];

// ---------------------------------------------------------------------------
// Role hierarchy — ascending priority (Cliente = lowest, Root = highest)
// AgenteIA is outside the human hierarchy.
// ---------------------------------------------------------------------------

const HUMAN_ROLE_ORDER: readonly SystemRole[] = [
  SystemRole.Cliente,
  SystemRole.Analista,
  SystemRole.Desarrollador,
  SystemRole.Revisor,
  SystemRole.Administrador,
  SystemRole.Root,
];

const ROLE_PRIORITY: Record<SystemRole, number> = {
  [SystemRole.Cliente]: 0,
  [SystemRole.Analista]: 1,
  [SystemRole.Desarrollador]: 2,
  [SystemRole.Revisor]: 3,
  [SystemRole.Administrador]: 4,
  [SystemRole.Root]: 5,
  [SystemRole.AgenteIA]: -1,
};

// ---------------------------------------------------------------------------
// Base permissions — defined per role WITHOUT inheritance.
// Inheritance is computed by walking the hierarchy at runtime.
// ---------------------------------------------------------------------------

const BASE_PERMISSIONS: Readonly<Record<SystemRole, readonly Permission[]>> = {
  [SystemRole.Cliente]: [
    Permissions.CONVERSATION_VIEW_OWN,
    Permissions.MESSAGE_CREATE,
    Permissions.REQUIREMENT_VIEW_OWN,
  ],
  [SystemRole.Analista]: [
    Permissions.CONVERSATION_VIEW_ORG,
    Permissions.REQUIREMENT_VIEW_ORG,
    Permissions.REQUIREMENT_CREATE,
    Permissions.REQUIREMENT_EDIT,
    Permissions.REQUIREMENT_REVIEW,
    Permissions.REQUIREMENT_APPROVE,
    Permissions.ISSUE_LINK,
    Permissions.ISSUE_VIEW,
    Permissions.REPOSITORY_VIEW,
  ],
  [SystemRole.Desarrollador]: [
    Permissions.REPOSITORY_SELECT,
    Permissions.TASK_START,
    Permissions.TASK_EXECUTE,
    Permissions.TASK_VIEW,
    Permissions.PR_VIEW,
    Permissions.PR_CREATE,
    Permissions.PR_COMMENT,
  ],
  [SystemRole.Revisor]: [
    Permissions.PR_APPROVE,
    Permissions.PR_REJECT,
  ],
  [SystemRole.Administrador]: [
    Permissions.USER_MANAGE,
    Permissions.REPO_MANAGE,
    Permissions.PROVIDER_MANAGE,
    Permissions.SKILL_MANAGE,
    Permissions.AUDIT_VIEW,
    Permissions.LIMITS_MANAGE,
  ],
  [SystemRole.Root]: [
    Permissions.SETTINGS_MANAGE,
    Permissions.MERGE_EXECUTE,
    Permissions.PUSH_MAIN,
  ],
  [SystemRole.AgenteIA]: [
    Permissions.REPOSITORY_VIEW,
    Permissions.BRANCH_CREATE,
    Permissions.COMMIT_CREATE,
    Permissions.PR_CREATE,
    Permissions.PR_COMMENT,
    Permissions.TASK_EXECUTE,
    Permissions.TASK_VIEW,
  ],
};

// ---------------------------------------------------------------------------
// Cached computed permissions — built lazily.
// ---------------------------------------------------------------------------

let _cachedByRole: Map<SystemRole, Set<string>> | null = null;

function buildPermissionsCache(): Map<SystemRole, Set<string>> {
  const cache = new Map<SystemRole, Set<string>>();

  const accumulated = new Set<string>();

  for (const role of HUMAN_ROLE_ORDER) {
    for (const perm of BASE_PERMISSIONS[role]) {
      accumulated.add(perm);
    }
    cache.set(role, new Set(accumulated));
  }

  cache.set(
    SystemRole.AgenteIA,
    new Set(BASE_PERMISSIONS[SystemRole.AgenteIA]),
  );

  return cache;
}

function permissionsCache(): Map<SystemRole, Set<string>> {
  if (_cachedByRole === null) {
    _cachedByRole = buildPermissionsCache();
  }
  return _cachedByRole;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export function getPermissionsForRoles(roles: SystemRole[]): string[] {
  if (roles.length === 0) return [];

  const cache = permissionsCache();
  const merged = new Set<string>();

  for (const role of roles) {
    for (const perm of cache.get(role) ?? []) {
      merged.add(perm);
    }
  }

  return [...merged].sort();
}

export function hasPermission(
  roles: SystemRole[],
  permission: string,
): boolean {
  if (roles.length === 0) return false;

  const cache = permissionsCache();
  for (const role of roles) {
    const perms = cache.get(role);
    if (perms && perms.has(permission)) return true;
  }
  return false;
}

export function getHighestRole(roles: SystemRole[]): SystemRole {
  if (roles.length === 0) {
    return SystemRole.Cliente;
  }

  let highest: SystemRole = SystemRole.Cliente;
  let highestPriority = ROLE_PRIORITY[SystemRole.Cliente];

  for (const role of roles) {
    const priority = ROLE_PRIORITY[role] ?? -99;
    if (priority > highestPriority) {
      highestPriority = priority;
      highest = role;
    }
  }

  return highest;
}

export function canAccessResource(
  roles: SystemRole[],
  resourceOrgId: string,
  userOrgId: string,
): boolean {
  if (resourceOrgId !== userOrgId) return false;
  return roles.length > 0;
}

export function getRolePriority(role: SystemRole): number {
  return ROLE_PRIORITY[role] ?? -99;
}

export function isHumanRole(role: SystemRole): boolean {
  return role !== SystemRole.AgenteIA;
}
