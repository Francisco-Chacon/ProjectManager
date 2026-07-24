import type { RequestContext } from "@inverai/contracts";
import { evaluateAbac, requireOrgMatch, type ABACContext } from "./abac";
import { hasPermission, type Permission } from "./rbac";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ResourceDescriptor {
  readonly type: string;
  readonly organizationId: string;
  readonly projectId?: string;
  readonly repositoryId?: string;
  readonly classification?: string;
  readonly ownerId?: string;
}

export interface AuthorizationResult {
  readonly allowed: boolean;
  readonly reason?: string;
}

// ---------------------------------------------------------------------------
// Authorization Error
// ---------------------------------------------------------------------------

export class AuthorizationError extends Error {
  public readonly reason: string;

  constructor(reason: string) {
    super(`Authorization denied: ${reason}`);
    this.name = "AuthorizationError";
    this.reason = reason;
  }
}

// ---------------------------------------------------------------------------
// Authorization Service
// ---------------------------------------------------------------------------

export class AuthorizationService {
  private readonly allowlistCache: Map<string, Set<string>> = new Map();

  authorize(
    ctx: RequestContext,
    resource: ResourceDescriptor,
    action: string,
  ): AuthorizationResult {
    // 1 — Organization isolation (non-negotiable)
    try {
      requireOrgMatch(ctx.organizationId, resource.organizationId);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Organization mismatch";
      return { allowed: false, reason: message };
    }

    // 2 — RBAC: check if any role holds the required permission
    if (!hasPermission(ctx.roles, action)) {
      return {
        allowed: false,
        reason: `RBAC: none of roles [${ctx.roles.join(", ")}] grant permission "${action}"`,
      };
    }

    // 3 — ABAC: evaluate attribute-based rules
    const abacCtx: ABACContext = {
      user: {
        id: ctx.userId,
        roles: ctx.roles,
        orgId: ctx.organizationId,
      },
      resource: {
        type: resource.type,
        orgId: resource.organizationId,
        projectId: resource.projectId,
        repoId: resource.repositoryId,
        classification: resource.classification,
        ownerId: resource.ownerId,
      },
      action,
      environment: "staging", // Default; caller should override for production
    };

    const abacDecision = evaluateAbac(abacCtx);
    if (!abacDecision.allowed) {
      return abacDecision;
    }

    return { allowed: true };
  }

  assertAuthorized(
    ctx: RequestContext,
    resource: ResourceDescriptor,
    action: string,
  ): void {
    const result = this.authorize(ctx, resource, action);
    if (!result.allowed) {
      throw new AuthorizationError(result.reason ?? "Access denied");
    }
  }

  filterByOrg<T extends { organizationId: string }>(
    items: T[],
    orgId: string,
  ): T[] {
    return items.filter((item) => item.organizationId === orgId);
  }

  buildOrgFilter(orgId: string): { organizationId: string } {
    return { organizationId: orgId };
  }

  setAllowlist(permission: Permission, roles: string[]): void {
    this.allowlistCache.set(permission, new Set(roles));
  }

  isAllowlisted(permission: Permission, role: string): boolean {
    const allowed = this.allowlistCache.get(permission);
    return allowed ? allowed.has(role) : false;
  }
}

export const authorizationService = new AuthorizationService();
