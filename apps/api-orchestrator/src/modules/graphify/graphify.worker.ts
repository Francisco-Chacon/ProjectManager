import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Job } from "bullmq";
import { Logger } from "@nestjs/common";
import { PrismaService } from "../../common/database/prisma.service";
import { Octokit } from "octokit";
import { createAppAuth } from "@octokit/auth-app";
import { randomUUID } from "crypto";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import { execSync } from "node:child_process";
import { tmpdir } from "node:os";
import type { CorrelationId, OrgId, ProjectId, RepoId } from "@inverai/contracts";
import type { GraphifyDatabase, GraphMetadata } from "@inverai/graphify-job";

const GITHUB_API_BASE = process.env["GITHUB_API_URL"] ?? "https://api.github.com";

interface GraphifyJobData {
  organizationId: string;
  projectId: string;
  repositoryId: string;
  commitSha: string;
  repoFullName: string;
}

@Processor("graphify-analysis")
export class GraphifyWorker extends WorkerHost {
  private readonly logger = new Logger(GraphifyWorker.name);

  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async process(job: Job<GraphifyJobData>): Promise<{ graphId: string; nodeCount: number }> {
    const { organizationId, projectId, repositoryId, commitSha, repoFullName } = job.data;
    const correlationId = `graphify-${repositoryId}-${commitSha}-${Date.now()}` as unknown as CorrelationId;

    this.logger.log(`Iniciando graphify para ${repoFullName} @ ${commitSha}`);

    const tmpDir = path.join(tmpdir(), `graphify-${randomUUID()}`);
    const workspacePath = path.join(tmpDir, "repo");

    try {
      await fs.mkdir(workspacePath, { recursive: true });

      await this.downloadRepo(repoFullName, commitSha, workspacePath);

      const { MinioAdapter } = await import("@inverai/storage-adapters");
      const objectStorage = new MinioAdapter();
      const db = this.createDatabaseAdapter();

      const { GraphifyService } = await import("@inverai/graphify-job");
      const service = new GraphifyService({ objectStorage, db });
      const result = await service.generateGraph(
        organizationId as unknown as OrgId,
        projectId as unknown as ProjectId,
        repositoryId as unknown as RepoId,
        commitSha,
      );

      const graph = await this.prisma.graph.create({
        data: {
          organizationId,
          projectId,
          repositoryId,
          commitSha,
          nodeCount: result.metadata.nodeCount,
          edgeCount: result.metadata.edgeCount,
          inferenceCount: result.metadata.inferenceCount,
          storageKey: result.storageKey,
          visualization: result.visualization,
          status: "completed",
        },
      });

      this.logger.log(`Graphify completado: ${graph.id} — ${result.metadata.nodeCount} nodos, ${result.metadata.edgeCount} aristas`);

      return { graphId: graph.id, nodeCount: result.metadata.nodeCount };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Graphify falló: ${message}`);

      await this.prisma.graph.create({
        data: {
          organizationId,
          projectId,
          repositoryId,
          commitSha,
          nodeCount: 0,
          edgeCount: 0,
          inferenceCount: 0,
          storageKey: "",
          status: "failed",
        },
      }).catch(() => {});

      throw error;
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
    }
  }

  private async downloadRepo(fullName: string, commitSha: string, dest: string): Promise<void> {
    const [owner, repo] = fullName.split("/");
    if (!owner || !repo) throw new Error(`Invalid repo fullName: ${fullName}`);

    const appId = process.env["GITHUB_APP_ID"] ?? "";
    const privateKey = (process.env["GITHUB_APP_PRIVATE_KEY"] ?? "").replace(/\\n/g, "\n");

    const octokit = new Octokit({
      authStrategy: createAppAuth,
      auth: { appId, privateKey },
    });

    const installation = await octokit.rest.apps.getRepoInstallation({ owner, repo });
    const installationId = installation.data.id;

    const tokenResponse = await octokit.rest.apps.createInstallationAccessToken({
      installation_id: installationId,
    });
    const token = tokenResponse.data.token;

    const archiveUrl = `${GITHUB_API_BASE}/repos/${owner}/${repo}/tarball/${commitSha}`;
    const tarPath = path.join(path.dirname(dest), "repo.tar.gz");

    const response = await fetch(archiveUrl, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "inverai-graphify",
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to download repo archive: ${response.status} ${response.statusText}`);
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    await fs.writeFile(tarPath, buffer);

    execSync(`tar -xzf "${tarPath}" --strip-components=1 -C "${dest}"`, {
      timeout: 60_000,
      stdio: "pipe",
    });

    await fs.unlink(tarPath).catch(() => {});
  }

  private createDatabaseAdapter() {
    return {
      findLatestGraph: async (projectId: unknown, repositoryId: unknown) => {
        const graph = await this.prisma.graph.findFirst({
          where: {
            projectId: projectId as string,
            repositoryId: repositoryId as string,
            status: "completed",
          },
          orderBy: { generatedAt: "desc" },
        });

        if (!graph) return null;

        return {
          projectId: graph.projectId as unknown as ProjectId,
          repositoryId: graph.repositoryId as unknown as RepoId,
          commitSha: graph.commitSha,
          generatedAt: graph.generatedAt.toISOString(),
          nodeCount: graph.nodeCount,
          edgeCount: graph.edgeCount,
          inferenceCount: graph.inferenceCount,
          storageKey: graph.storageKey,
          visualizationKey: undefined,
        };
      },

      saveGraphMetadata: async (metadata: GraphMetadata) => {
        const repo = await this.prisma.repository.findUnique({
          where: { id: String(metadata.repositoryId) },
        });

        const existing = await this.prisma.graph.findFirst({
          where: {
            projectId: String(metadata.projectId),
            repositoryId: String(metadata.repositoryId),
            commitSha: metadata.commitSha,
          },
        });

        const data = {
          organizationId: repo?.organizationId ?? "",
          projectId: String(metadata.projectId),
          repositoryId: String(metadata.repositoryId),
          commitSha: metadata.commitSha,
          nodeCount: metadata.nodeCount,
          edgeCount: metadata.edgeCount,
          inferenceCount: metadata.inferenceCount,
          storageKey: metadata.storageKey,
          status: "completed" as const,
        };

        if (existing) {
          await this.prisma.graph.update({ where: { id: existing.id }, data });
          return;
        }

        await this.prisma.graph.create({ data });
      },
    };
  }
}
