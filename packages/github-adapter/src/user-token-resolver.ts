export interface UserTokenSource {
  /** Returns the GitHub PAT for userId, or null if not configured */
  resolve(userId: string): Promise<string | null>;
  /** Stores a PAT for the user (encrypted) */
  store(userId: string, token: string): Promise<void>;
  /** Removes the user's PAT */
  revoke(userId: string): Promise<void>;
}

export class GitHubTokenResolver {
  constructor(
    private readonly orgToken: string | null,
    private readonly userTokenSource: UserTokenSource | null,
  ) {}

  /** Resuelve el token prioritario: PAT del usuario > GitHub App de la org */
  async resolve(userId?: string): Promise<{ token: string; source: "user" | "org" } | null> {
    if (userId && this.userTokenSource) {
      const userToken = await this.userTokenSource.resolve(userId);
      if (userToken) return { token: userToken, source: "user" };
    }
    if (this.orgToken) return { token: this.orgToken, source: "org" };
    return null;
  }
}
