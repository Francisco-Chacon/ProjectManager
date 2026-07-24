import { Injectable, Logger } from "@nestjs/common";
import { Cache } from "cache-manager";
import { Inject } from "@nestjs/common";
import { CACHE_MANAGER } from "@nestjs/cache-manager";
import { PrismaService } from "../../common/database/prisma.service";

export interface OrgRateLimit {
  shortTtl: number;
  shortLimit: number;
  mediumTtl: number;
  mediumLimit: number;
  longTtl: number;
  longLimit: number;
}

const DEFAULTS: OrgRateLimit = {
  shortTtl: 1_000,
  shortLimit: 10,
  mediumTtl: 10_000,
  mediumLimit: 50,
  longTtl: 60_000,
  longLimit: 200,
};

const CACHE_TTL_MS = 30_000;

@Injectable()
export class RateLimitService {
  private readonly logger = new Logger(RateLimitService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
  ) {}

  async getLimits(orgId?: string): Promise<OrgRateLimit> {
    if (!orgId) return DEFAULTS;

    const cacheKey = `rate_limit:${orgId}`;
    const cached = await this.cache.get<OrgRateLimit>(cacheKey);
    if (cached) return cached;

    const getVal = async (key: string): Promise<string | null> => {
      const s = await this.prisma.systemSetting.findUnique({
        where: { organizationId_group_key: { organizationId: orgId, group: "rate_limit", key } },
      });
      return s?.value ?? null;
    };

    const result: OrgRateLimit = {
      shortTtl: parseInt((await getVal("short_ttl")) ?? String(DEFAULTS.shortTtl), 10),
      shortLimit: parseInt((await getVal("short_limit")) ?? String(DEFAULTS.shortLimit), 10),
      mediumTtl: parseInt((await getVal("medium_ttl")) ?? String(DEFAULTS.mediumTtl), 10),
      mediumLimit: parseInt((await getVal("medium_limit")) ?? String(DEFAULTS.mediumLimit), 10),
      longTtl: parseInt((await getVal("long_ttl")) ?? String(DEFAULTS.longTtl), 10),
      longLimit: parseInt((await getVal("long_limit")) ?? String(DEFAULTS.longLimit), 10),
    };

    await this.cache.set(cacheKey, result, CACHE_TTL_MS);
    return result;
  }
}
