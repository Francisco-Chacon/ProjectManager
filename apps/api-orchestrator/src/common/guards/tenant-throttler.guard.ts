import { Injectable, Inject } from "@nestjs/common";
import { ThrottlerGuard, ThrottlerRequest } from "@nestjs/throttler";
import { RateLimitService, OrgRateLimit } from "../../modules/rate-limit/rate-limit.service";

@Injectable()
export class TenantThrottlerGuard extends ThrottlerGuard {
  @Inject(RateLimitService)
  private readonly rateLimitService!: RateLimitService;

  protected override async getTracker(req: Record<string, unknown>): Promise<string> {
    const user = req.user as { organizationId?: string } | undefined;
    if (user?.organizationId) {
      return `tenant:${user.organizationId}`;
    }
    return req.ip as string;
  }

  protected override async handleRequest(requestProps: ThrottlerRequest): Promise<boolean> {
    const req = requestProps.context.switchToHttp().getRequest();
    const user = req.user as { organizationId?: string } | undefined;
    const orgId = user?.organizationId;

    const limits = await this.rateLimitService.getLimits(orgId);
    const name = requestProps.throttler.name as keyof OrgRateLimit | undefined;

    const limit = name ? this.resolveOrgLimit(limits, name) : requestProps.limit;
    const ttl = name ? this.resolveOrgTtl(limits, name) : requestProps.ttl;

    return super.handleRequest({
      ...requestProps,
      limit,
      ttl,
    });
  }

  private resolveOrgLimit(limits: OrgRateLimit, name: string): number {
    switch (name) {
      case "short": return limits.shortLimit;
      case "medium": return limits.mediumLimit;
      case "long": return limits.longLimit;
      default: return limits.shortLimit;
    }
  }

  private resolveOrgTtl(limits: OrgRateLimit, name: string): number {
    switch (name) {
      case "short": return limits.shortTtl;
      case "medium": return limits.mediumTtl;
      case "long": return limits.longTtl;
      default: return limits.shortTtl;
    }
  }
}
