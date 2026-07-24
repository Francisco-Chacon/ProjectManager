import { SystemRole } from "@inverai/contracts";
import { getHighestRole, isHumanRole } from "./rbac";

// ---------------------------------------------------------------------------
// ABAC types
// ---------------------------------------------------------------------------

export interface ABACUserContext {
  readonly id: string;
  readonly roles: SystemRole[];
  readonly orgId: string;
}

export interface ABACResourceContext {
  readonly type: string;
  readonly orgId: string;
  readonly projectId?: string;
  readonly repoId?: string;
  readonly classification?: string;
  readonly ownerId?: string;
}

export interface ABACContext {
  readonly user: ABACUserContext;
  readonly resource: ABACResourceContext;
  readonly action: string;
  readonly environment: string;
}

export interface ABACDecision {
  readonly allowed: boolean;
  readonly reason?: string;
}

// ---------------------------------------------------------------------------
// ABAC evaluation
// ---------------------------------------------------------------------------

export function evaluateAbac(context: ABACContext): ABACDecision {
  const denied = (reason: string): ABACDecision => ({
    allowed: false,
    reason,
  });

  // R1 — Cross-organization access is ALWAYS denied.
  if (context.user.orgId !== context.resource.orgId) {
    return denied(
      `Cross-org access denied: user org "${context.user.orgId}" cannot access resource org "${context.resource.orgId}"`,
    );
  }

  // R2 — Data classification checks.
  const classification = context.resource.classification?.toLowerCase();

  if (classification === "restricted") {
    if (!context.user.roles.includes(SystemRole.Administrador)) {
      return denied(
        "Restricted data: only organization administrators may access",
      );
    }
  }

  if (classification === "confidential" || classification === "confidencial") {
    const highest = getHighestRole(context.user.roles);
    const allowed =
      highest === SystemRole.Administrador ||
      highest === SystemRole.Revisor ||
      highest === SystemRole.Desarrollador ||
      highest === SystemRole.Analista;

    if (!allowed) {
      return denied(
        "Confidential data: analysts and above required",
      );
    }
  }

  // R3 — Environment-based: production only allows human roles to approve.
  if (context.environment === "production" && context.action.endsWith(":approve")) {
    const hasHuman = context.user.roles.some(isHumanRole);
    if (!hasHuman) {
      return denied(
        "Production environment: only human roles may approve",
      );
    }
  }

  // R4 — Resource ownership: Cliente can only modify resources they own.
  const highestRole = getHighestRole(context.user.roles);
  const isModification =
    context.action.includes(":edit") ||
    context.action.includes(":delete") ||
    context.action.includes(":update") ||
    context.action.includes(":modify");

  if (
    highestRole === SystemRole.Cliente &&
    isModification &&
    context.resource.ownerId !== undefined &&
    context.resource.ownerId !== context.user.id
  ) {
    return denied(
      `Cliente role: can only modify own resources (ownerId: "${context.resource.ownerId}", userId: "${context.user.id}")`,
    );
  }

  return { allowed: true };
}

// ---------------------------------------------------------------------------
// Utility checks
// ---------------------------------------------------------------------------

export function isCrossOrgAccess(context: ABACContext): boolean {
  return context.user.orgId !== context.resource.orgId;
}

export function requireOrgMatch(
  userOrgId: string,
  resourceOrgId: string,
): void {
  if (userOrgId !== resourceOrgId) {
    throw new Error(
      `Organization mismatch: user "${userOrgId}" cannot access resources from "${resourceOrgId}"`,
    );
  }
}
