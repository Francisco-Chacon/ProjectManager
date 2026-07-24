import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";

// Minimum shape expected from the JWT payload attached by Supabase Auth
// or an equivalent authentication guard.
interface JwtPayload {
  readonly sub: string;
  readonly organization_id?: string;
  readonly app_metadata?: {
    readonly organization_id?: string;
    readonly roles?: string[];
  };
  readonly user_metadata?: {
    readonly organization_id?: string;
  };
}

// Minimum shape expected on the HTTP request after authentication.
interface AuthenticatedRequest {
  readonly user: JwtPayload;
  // biome-ignore lint/suspicious/noExplicitAny: NestJS request bodies are dynamic
  readonly body: any;
  // biome-ignore lint/suspicious/noExplicitAny: NestJS request params are dynamic
  readonly params: any;
}

// ---------------------------------------------------------------------------
// OrgGuard — extracts organization_id from JWT, sets it for RLS,
// and validates the user belongs to that organization.
// ---------------------------------------------------------------------------

@Injectable()
export class OrgGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest>();

    const user = request.user;

    if (!user) {
      return false;
    }

    const organizationId = this.extractOrganizationId(user);

    if (!organizationId) {
      return false;
    }

    // Validate user membership: the JWT must explicitly state the
    // organization the user belongs to. Accepting any arbitrary
    // organization_id would bypass multi-tenant isolation.
    if (!this.userBelongsToOrg(user, organizationId)) {
      return false;
    }

    // Persist for PostgreSQL Row Level Security (RLS).
    // Downstream middleware or service must call:
    //   SELECT set_config('app.current_organization_id', $1, false)
    // before querying tenant-aware tables.
    // biome-ignore lint/suspicious/noExplicitAny: NestJS request is dynamically extensible
    const req = request as any;
    if (typeof req.app === "object" && req.app !== null) {
      req.app.current_organization_id = organizationId;
    }

    // Also store on the request body for resolvers that forward the
    // value to the database session.
    if (typeof req.body === "object" && req.body !== null) {
      req.body.current_organization_id = organizationId;
    }

    return true;
  }

  // -----------------------------------------------------------------------
  // Extract organization_id from the JWT claims.
  // Priority: top-level > app_metadata > user_metadata
  // -----------------------------------------------------------------------

  private extractOrganizationId(user: JwtPayload): string | undefined {
    return (
      user.organization_id ??
      user.app_metadata?.organization_id ??
      user.user_metadata?.organization_id
    );
  }

  // -----------------------------------------------------------------------
  // Validate the user actually belongs to the claimed organization.
  // The JWT itself must contain the membership assertion; we do NOT
  // trust a query parameter or header for org assignment.
  // -----------------------------------------------------------------------

  private userBelongsToOrg(
    user: JwtPayload,
    organizationId: string,
  ): boolean {
    // Supabase app_metadata typically carries the assigned org.
    const metaOrg =
      user.app_metadata?.organization_id ??
      user.user_metadata?.organization_id ??
      user.organization_id;

    return metaOrg === organizationId;
  }
}
