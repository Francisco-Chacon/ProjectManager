import { Controller, Get, Post, Body, Query } from "@nestjs/common";
import { ApiOperation } from "@nestjs/swagger";
import { Octokit } from "octokit";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { PrismaService } from "../../common/database/prisma.service";
import { CryptoService } from "../../common/crypto.service";
import { SettingsService } from "../settings/settings.service";
import { ForgejoAdapter } from "@inverai/forgejo-adapter";
import type { CorrelationId } from "@inverai/contracts";

const GITHUB_API_BASE = process.env["GITHUB_API_URL"] ?? "https://api.github.com";

interface GitHubRepo {
  id: number;
  name: string;
  full_name: string;
  private: boolean;
  html_url: string;
  owner: { login: string };
  default_branch: string;
  description: string | null;
}

@Controller("github")
export class GitHubDiscoverController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly settings: SettingsService,
  ) {}

  private async getToken(userId: string): Promise<string | null> {
    const key = await this.prisma.userProviderKey.findFirst({
      where: { userId, provider: "github" },
    });
    if (!key?.apiKeyEncrypted) return null;
    return this.crypto.decrypt(key.apiKeyEncrypted);
  }

  private async getForgejoToken(userId: string): Promise<string | null> {
    const key = await this.prisma.userProviderKey.findFirst({
      where: { userId, provider: "forgejo" },
    });
    if (!key?.apiKeyEncrypted) return null;
    return this.crypto.decrypt(key.apiKeyEncrypted);
  }

  private async githubApi(token: string, path: string): Promise<any> {
    const res = await fetch(`${GITHUB_API_BASE}${path}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
    });
    if (!res.ok) throw new Error(`GitHub API: ${res.status} ${res.statusText}`);
    return res.json();
  }

  @Get("repos")
  @ApiOperation({ summary: "List repos accesibles via tu token GitHub" })
  async listUserRepos(@CurrentUser("id") userId: string): Promise<GitHubRepo[]> {
    const token = await this.getToken(userId);
    if (!token) return [];

    const allRepos: GitHubRepo[] = [];
    let page = 1;
    while (true) {
      const data = await this.githubApi(
        token,
        `/user/repos?per_page=100&page=${page}&sort=updated&affiliation=owner,collaborator,organization_member`,
      );
      allRepos.push(...data);
      if (data.length < 100) break;
      page++;
    }

    return allRepos;
  }

  @Post("import-repo")
  @ApiOperation({ summary: "Importar un repo de GitHub a la plataforma" })
  async importRepo(
    @CurrentUser("organizationId") orgId: string,
    @CurrentUser("id") userId: string,
    @Body() body: { fullName: string; projectId?: string },
  ) {
    const token = await this.getToken(userId);
    if (!token) throw new Error("No tenés token GitHub configurado");

    try {
      const existing = await this.prisma.repository.findFirst({
        where: { organizationId: orgId, fullName: body.fullName },
      });

      if (existing) {
        return { ok: false, message: "El repositorio ya existe en la plataforma" };
      }

      let projectId = body.projectId;
      if (!projectId) {
        const defaultProject = await this.prisma.project.findFirst({
          where: { organizationId: orgId },
          orderBy: { createdAt: "asc" },
        });
        if (!defaultProject) {
          return { ok: false, message: "No hay proyectos en la organización. Creá uno primero." };
        }
        projectId = defaultProject.id;
      }

      // Intentar obtener detalles via API, fallback a datos mínimos si 403
      let repo: any = null;
      try {
        const [owner, rep] = body.fullName.split("/");
        repo = await this.githubApi(token, `/repos/${owner}/${rep}`);
      } catch {
        // Fallback: construir con los datos que tenemos del listado
        repo = {
          id: 0,
          full_name: body.fullName,
          name: body.fullName.split("/")[1],
          html_url: `https://github.com/${body.fullName}`,
          default_branch: "main",
        };
      }

      const created = await this.prisma.repository.create({
        data: {
          organizationId: orgId,
          projectId: projectId,
          fullName: repo.full_name,
          url: repo.html_url,
          platform: "github",
          isAuthorized: true,
          defaultBranch: repo.default_branch ?? "main",
          githubId: repo.id ?? 0,
        },
      });

      return { ok: true, repository: created };
    } catch (err: any) {
      return { ok: false, message: err.message ?? "Error al importar" };
    }
  }

  @Get("branches")
  @ApiOperation({ summary: "List branches of a repo (GitHub or Forgejo)" })
  async listBranches(
    @CurrentUser("id") userId: string,
    @Query("repo") fullName: string,
    @Query("platform") platform?: string,
  ) {
    if (!fullName) return [];
    const [owner, repo] = fullName.split("/");
    if (!owner || !repo) return [];

    // Determinar plataforma: parámetro explícito > BD > default "github"
    let resolvedPlatform = platform ?? "github";
    try {
      const storedRepo = await this.prisma.repository.findFirst({
        where: { fullName },
        select: { platform: true },
      });
      if (storedRepo?.platform) {
        resolvedPlatform = storedRepo.platform;
      }
    } catch {
      // Si la consulta falla, usar el default
    }

    if (resolvedPlatform === "forgejo") {
      return this.listBranchesForgejo(owner, repo);
    }

    return this.listBranchesGitHub(userId, owner, repo);
  }

  private async listBranchesGitHub(
    userId: string,
    owner: string,
    repo: string,
  ): Promise<Array<{ name: string }>> {
    const token = await this.getToken(userId);
    if (!token) return [];

    try {
      const octokit = new Octokit({ auth: token });
      const { data: branches } = await octokit.rest.repos.listBranches({
        owner,
        repo,
        per_page: 100,
      });
      return branches.map((b) => ({ name: b.name }));
    } catch (err: any) {
      console.error("GitHub branches error:", err.message || err);
      return [];
    }
  }

  private async listBranchesForgejo(
    owner: string,
    repo: string,
  ): Promise<Array<{ name: string }>> {
    const config = await this.getForgejoConfig();
    if (!config) {
      console.error("Forgejo branches error: Forgejo config not found");
      return [];
    }

    try {
      const adapter = new ForgejoAdapter({
        baseUrl: config.url,
        token: config.token,
      });
      const result = await adapter.listBranches(
        owner,
        repo,
        "discover-branches" as CorrelationId,
      );
      if (!result.ok) {
        console.error("Forgejo branches error:", result.error?.message);
        return [];
      }
      return result.value.map((b) => ({ name: b.name }));
    } catch (err: any) {
      console.error("Forgejo branches error:", err.message || err);
      return [];
    }
  }

  async getForgejoConfig(): Promise<{ url: string; token: string } | null> {
    const url = process.env["FORGEJO_URL"];
    const token = process.env["FORGEJO_TOKEN"];
    if (url && token) return { url, token };

    try {
      const org = await this.prisma.organization.findFirst();
      if (!org) return null;
      const dbUrl = await this.settings.getRawValue(org.id, "forgejo", "forgejo_url");
      const dbToken = await this.settings.getRawValue(org.id, "forgejo", "forgejo_token");
      if (dbUrl && dbToken) return { url: dbUrl, token: dbToken };
    } catch { /* DB not available */ }
    return null;
  }

  @Get("forgejo/repos")
  @ApiOperation({ summary: "List repos de Forgejo" })
  async listForgejoRepos() {
    const config = await this.getForgejoConfig();
    if (!config) return [];

    try {
      const res = await fetch(`${config.url}/api/v1/user/repos`, {
        headers: { Authorization: `token ${config.token}`, Accept: "application/json" },
      });
      if (!res.ok) return [];
      const repos = (await res.json()) as any[];
      return repos.map((r: any) => ({
        id: r.id,
        name: r.name,
        full_name: r.full_name,
        private: r.private,
        html_url: r.html_url,
        default_branch: r.default_branch,
        description: r.description || null,
      }));
    } catch {
      return [];
    }
  }

  @Post("forgejo/import-repo")
  @ApiOperation({ summary: "Importar un repo de Forgejo a la plataforma" })
  async importForgejoRepo(
    @CurrentUser("organizationId") orgId: string,
    @Body() body: { fullName: string; projectId?: string; htmlUrl?: string; defaultBranch?: string },
  ) {
    const existing = await this.prisma.repository.findFirst({
      where: { organizationId: orgId, fullName: body.fullName },
    });
    if (existing) return { ok: false, message: "El repositorio ya existe en la plataforma" };

    let projectId = body.projectId;
    if (!projectId) {
      const defaultProject = await this.prisma.project.findFirst({
        where: { organizationId: orgId },
        orderBy: { createdAt: "asc" },
      });
      if (!defaultProject) return { ok: false, message: "No hay proyectos. Creá uno primero." };
      projectId = defaultProject.id;
    }

    const created = await this.prisma.repository.create({
      data: {
        organizationId: orgId,
        projectId,
        fullName: body.fullName,
        url: body.htmlUrl || "",
        platform: "forgejo",
        isAuthorized: true,
        defaultBranch: body.defaultBranch || "main",
        githubId: 0,
      },
    });
    return { ok: true, repository: created };
  }
}
