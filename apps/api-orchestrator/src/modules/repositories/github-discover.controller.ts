import { Controller, Get, Post, Body, Query } from "@nestjs/common";
import { ApiOperation } from "@nestjs/swagger";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { PrismaService } from "../../common/database/prisma.service";
import { CryptoService } from "../../common/crypto.service";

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
  ) {}

  private async getToken(userId: string): Promise<string | null> {
    const key = await this.prisma.userProviderKey.findFirst({
      where: { userId, provider: "github" },
    });
    if (!key?.apiKeyEncrypted) return null;
    return this.crypto.decrypt(key.apiKeyEncrypted);
  }

  private async githubApi(token: string, path: string): Promise<any> {
    const res = await fetch(`https://api.github.com${path}`, {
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
  @ApiOperation({ summary: "List branches of a GitHub repo" })
  async listBranches(
    @CurrentUser("id") userId: string,
    @Query("repo") fullName: string,
  ) {
    if (!fullName) return [];
    const token = await this.getToken(userId);
    if (!token) return [];

    try {
      const [owner, repo] = fullName.split("/");
      const branches: Array<{ name: string }> = await this.githubApi(token, `/repos/${owner}/${repo}/branches?per_page=100`);
      return branches.map((b: any) => ({ name: b.name }));
    } catch (err: any) {
      console.error("GitHub branches error:", err.message || err);
      return [];
    }
  }
}
