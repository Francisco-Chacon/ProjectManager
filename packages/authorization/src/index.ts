// ---------------------------------------------------------------------------
// InverAI — Authorization package
// ---------------------------------------------------------------------------

// RBAC
export {
  Permissions,
  getPermissionsForRoles,
  hasPermission,
  getHighestRole,
  canAccessResource,
  getRolePriority,
  isHumanRole,
} from "./rbac";
export type { Permission } from "./rbac";

// ABAC
export {
  evaluateAbac,
  isCrossOrgAccess,
  requireOrgMatch,
} from "./abac";
export type {
  ABACUserContext,
  ABACResourceContext,
  ABACContext,
  ABACDecision,
} from "./abac";

// Authorization Service
export {
  AuthorizationService,
  AuthorizationError,
  authorizationService,
} from "./authorization.service";
export type { ResourceDescriptor, AuthorizationResult } from "./authorization.service";

// Guards
export { OrgGuard } from "./guards/org.guard";
