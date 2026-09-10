import { Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../../common/database/prisma.service";
import { CryptoService } from "../../common/crypto.service";
import { SettingsService } from "../settings/settings.service";
import { GitHubAdapter, GitHubTokenResolver } from "@inverai/github-adapter";
import { ForgejoAdapter } from "@inverai/forgejo-adapter";
import { GitHubUserTokenSource } from "../user-provider-keys/github-token-source";
import type { GitHostingPort } from "@inverai/contracts";

/**
 * Registry de proveedores de hosting git.
 *
 * Cada proveedor se resuelve por su `platform` (github, forgejo, gitlab, ...).
 *
 * - GitHub usa una GitHub App (appId + privateKey + clientId + clientSecret),
 *   configurada por settings de la org o env vars.
 * - Los proveedores genéricos (forgejo, gitlab, bitbucket, gitea, ...) usan
 *   URL + token, leídos de la tabla `providers` (fuente única) con fallback a env.
 *
 * Para agregar un proveedor nuevo:
 *   1. Implementar un adaptador que cumpla GitHostingPort.
 *   2. Registrar su factory en `resolve`.
 *   3. (Opcional) agregar un preset de baseUrl en provider-presets.
 */
@Injectable()
export class GitProviderRegistry {
  private readonly logger = new Logger(GitProviderRegistry.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly settings: SettingsService,
    private readonly githubUserTokenSource: GitHubUserTokenSource,
  ) {}

  async resolve(
    platform: string,
    orgId?: string,
    userId?: string,
  ): Promise<GitHostingPort | null> {
    const normalized = (platform || "github").toLowerCase();

    switch (normalized) {
      case "github":
        return this.buildGitHub(orgId, userId);
      case "forgejo":
        return this.buildUrlTokenProvider("forgejo", orgId);
      default:
        this.logger.warn(`Proveedor git "${platform}" no soportado aún`);
        return null;
    }
  }

  private async buildGitHub(orgId?: string, userId?: string): Promise<GitHostingPort | null> {
    let appId = process.env["GITHUB_APP_ID"] ?? "";
    let privateKey = (process.env["GITHUB_APP_PRIVATE_KEY"] ?? "").replace(/\\n/g, "\n");
    let clientId = process.env["GITHUB_APP_CLIENT_ID"] ?? undefined;
    let clientSecret = process.env["GITHUB_APP_CLIENT_SECRET"] ?? undefined;
    let orgPat = process.env["GITHUB_ORG_PAT"] ?? null;

    if (orgId) {
      const dbAppId = await this.settings.getRawValue(orgId, "api_keys", "github_app_id");
      const dbPrivateKey = await this.settings.getRawValue(orgId, "api_keys", "github_private_key");
      const dbClientId = await this.settings.getRawValue(orgId, "api_keys", "github_app_client_id");
      const dbClientSecret = await this.settings.getRawValue(orgId, "api_keys", "github_app_client_secret");
      const dbOrgPat = await this.settings.getRawValue(orgId, "git_hosting", "github_org_pat");
      if (dbAppId) appId = dbAppId;
      if (dbPrivateKey) privateKey = dbPrivateKey.replace(/\\n/g, "\n");
      if (dbClientId) clientId = dbClientId;
      if (dbClientSecret) clientSecret = dbClientSecret;
      if (dbOrgPat) orgPat = dbOrgPat;
    }

    if (!appId || !privateKey) {
      this.logger.warn("GitHub no configurado (falta GITHUB_APP_ID / GITHUB_APP_PRIVATE_KEY)");
      return null;
    }

    const adapter = new GitHubAdapter({ appId, privateKey, clientId, clientSecret });
    const resolver = new GitHubTokenResolver(orgPat, this.githubUserTokenSource);
    adapter.setTokenResolver(resolver);
    if (userId && typeof (adapter as any).setCurrentUser === "function") {
      (adapter as GitHubAdapter).setCurrentUser(userId);
    }
    return adapter;
  }

  private async buildUrlTokenProvider(
    name: string,
    orgId?: string,
  ): Promise<GitHostingPort | null> {
    const config = await this.loadUrlTokenConfig(orgId, name);
    const baseUrl = config?.baseUrl ?? process.env[`${name.toUpperCase()}_URL`] ?? "";
    const token = config?.token ?? process.env[`${name.toUpperCase()}_TOKEN`] ?? "";

    if (!baseUrl || !token) {
      this.logger.warn(`${name} no configurado (falta URL / token)`);
      return null;
    }

    if (name === "forgejo") {
      return new ForgejoAdapter({ baseUrl, token });
    }

    this.logger.warn(`Adaptador para "${name}" no implementado aún`);
    return null;
  }

  private async loadUrlTokenConfig(
    orgId: string | undefined,
    name: string,
  ): Promise<{ baseUrl: string; token: string } | null> {
    if (!orgId) return null;
    try {
      const provider = await this.prisma.provider.findFirst({
        where: { organizationId: orgId, name: { equals: name, mode: "insensitive" } },
      });
      if (provider?.apiKeyEncrypted) {
        const token = this.crypto.decrypt(provider.apiKeyEncrypted);
        return { baseUrl: provider.baseUrl ?? "", token };
      }
    } catch (error) {
      this.logger.warn(`No se pudo cargar config de proveedor git "${name}": ${(error as Error).message}`);
    }

    try {
      const dbUrl = (await this.settings.getRawValue(orgId, "git_hosting", `${name}_url`))?.trim();
      const dbToken = (await this.settings.getRawValue(orgId, "git_hosting", `${name}_token`))?.trim();
      if (dbUrl && dbToken) return { baseUrl: dbUrl, token: dbToken };
    } catch {
      // fallback a env
    }

    return null;
  }
}
