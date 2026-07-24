// ---------------------------------------------------------------------------
// InverAI — GitHub Adapter: GitHub App Service
// Manages installation tokens with in-memory caching.
// Tokens are ALWAYS short-lived (1 hour max), scoped to specific repos.
// ---------------------------------------------------------------------------

interface CachedToken {
  readonly token: string;
  readonly expiresAt: Date;
}

export class GitHubAppService {
  private readonly tokenCache = new Map<string, CachedToken>();
  private readonly TOKEN_TTL_MS = 55 * 60 * 1000;

  private cacheKey(owner: string, repo: string): string {
    return `${owner}/${repo}`;
  }

  get(owner: string, repo: string): string | null {
    const key = this.cacheKey(owner, repo);
    const cached = this.tokenCache.get(key);

    if (!cached) {
      return null;
    }

    if (Date.now() >= cached.expiresAt.getTime()) {
      this.tokenCache.delete(key);
      return null;
    }

    return cached.token;
  }

  set(owner: string, repo: string, token: string, expiresAt: Date): void {
    const key = this.cacheKey(owner, repo);
    this.tokenCache.set(key, { token, expiresAt });
  }

  invalidate(owner: string, repo: string): void {
    const key = this.cacheKey(owner, repo);
    this.tokenCache.delete(key);
  }

  invalidateAll(): void {
    this.tokenCache.clear();
  }

  get size(): number {
    return this.tokenCache.size;
  }

  getExpiration(owner: string, repo: string): Date | null {
    const cached = this.tokenCache.get(this.cacheKey(owner, repo));
    return cached ? new Date(cached.expiresAt) : null;
  }
}
