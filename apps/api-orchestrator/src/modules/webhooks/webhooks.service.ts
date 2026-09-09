import { Injectable, Logger } from "@nestjs/common";
import { createHmac, timingSafeEqual } from "node:crypto";
import { PrismaService } from "../../common/database/prisma.service";

type GitHubEvent = "push" | "pull_request" | "issues" | "installation" | "ping";

interface WebhookHeaders {
  event: GitHubEvent;
  signature: string;
  deliveryId: string;
}

@Injectable()
export class WebhooksService {
  private readonly logger = new Logger(WebhooksService.name);
  private readonly webhookSecret: string;

  constructor(private readonly prisma: PrismaService) {
    this.webhookSecret = process.env["GITHUB_WEBHOOK_SECRET"] ?? "dev-webhook-secret";
  }

  verifySignature(payload: string, signatureHeader: string): boolean {
    if (!signatureHeader) return false;

    const sig = signatureHeader.startsWith("sha256=") ? signatureHeader.slice(7) : signatureHeader;
    const expected = createHmac("sha256", this.webhookSecret).update(payload, "utf8").digest("hex");

    if (sig.length !== expected.length) return false;

    try {
      return timingSafeEqual(Buffer.from(sig, "utf8"), Buffer.from(expected, "utf8"));
    } catch {
      return false;
    }
  }

  async processEvent(
    headers: WebhookHeaders,
    payload: Record<string, unknown>,
  ): Promise<void> {
    const deliveryId = headers.deliveryId;

    try {
      switch (headers.event) {
        case "ping":
          this.logger.log(`[${deliveryId}] Ping received`);
          break;

        case "push":
          await this.handlePush(deliveryId, payload);
          break;

        case "pull_request":
          await this.handlePullRequest(deliveryId, payload);
          break;

        case "issues":
          await this.handleIssues(deliveryId, payload);
          break;

        case "installation":
          await this.handleInstallation(deliveryId, payload);
          break;

        default:
          this.logger.warn(`[${deliveryId}] Unhandled event: ${headers.event}`);
      }
    } catch (error) {
      this.logger.error(`[${deliveryId}] Error processing ${headers.event}: ${(error as Error).message}`);
    }
  }

  private async handlePush(deliveryId: string, payload: Record<string, unknown>): Promise<void> {
    const repoFullName = (payload.repository as Record<string, unknown>)?.full_name as string;
    const ref = payload.ref as string;
    const branch = ref?.replace("refs/heads/", "");
    const commits = payload.commits as Array<Record<string, unknown>>;

    this.logger.log(`[${deliveryId}] Push to ${repoFullName}:${branch} (${commits?.length ?? 0} commits)`);

    if (!repoFullName || !branch) return;

    const repo = await this.prisma.repository.findFirst({
      where: { fullName: repoFullName },
    });

    if (!repo) {
      this.logger.warn(`[${deliveryId}] Unknown repository: ${repoFullName}`);
      return;
    }

    await this.prisma.auditEvent.create({
      data: {
        organizationId: repo.organizationId,
        projectId: repo.projectId,
        action: "github.push",
        resourceType: "repository",
        resourceId: repo.id,
        metadata: {
          deliveryId,
          branch,
          commitCount: commits?.length ?? 0,
          ref,
        },
        correlationId: deliveryId,
      },
    });
  }

  private async handlePullRequest(deliveryId: string, payload: Record<string, unknown>): Promise<void> {
    const repoFullName = (payload.repository as Record<string, unknown>)?.full_name as string | undefined;
    const action = payload.action as string;
    const pr = payload.pull_request as Record<string, unknown> | undefined;

    this.logger.log(`[${deliveryId}] PR ${action} on ${repoFullName}#${pr?.number}`);

    if (!repoFullName) return;

    const repo = await this.prisma.repository.findFirst({
      where: { fullName: repoFullName },
    });

    if (!repo) {
      this.logger.warn(`[${deliveryId}] Unknown repository: ${repoFullName}`);
      return;
    }

    await this.prisma.auditEvent.create({
      data: {
        organizationId: repo.organizationId,
        projectId: repo.projectId,
        action: `github.pull_request.${action}`,
        resourceType: "pull_request",
        resourceId: String(pr?.number ?? ""),
        metadata: {
          deliveryId,
          prNumber: pr?.number ?? null,
          prTitle: (pr?.title as string) ?? null,
          prUrl: (pr?.html_url as string) ?? null,
          action,
        } as any,
        correlationId: deliveryId,
      },
    });

    if (pr?.number && (action === "closed" || action === "merged" || action === "reopened")) {
      const merged = action === "merged" || (action === "closed" && Boolean((pr as any).merged));
      const newStatus = action === "reopened" ? "open" : merged ? "merged" : "closed";
      await this.prisma.pullRequest.updateMany({
        where: { repositoryId: repo.id, githubPrNumber: Number(pr.number) },
        data: { status: newStatus },
      });
    }
  }

  private async handleIssues(deliveryId: string, payload: Record<string, unknown>): Promise<void> {
    const repoFullName = (payload.repository as Record<string, unknown>)?.full_name as string | undefined;
    const action = payload.action as string;
    const issue = payload.issue as Record<string, unknown> | undefined;

    this.logger.log(`[${deliveryId}] Issue ${action} on ${repoFullName}#${issue?.number}`);

    if (!repoFullName) return;

    const repo = await this.prisma.repository.findFirst({
      where: { fullName: repoFullName },
    });

    if (!repo) {
      this.logger.warn(`[${deliveryId}] Unknown repository: ${repoFullName}`);
      return;
    }

    await this.prisma.auditEvent.create({
      data: {
        organizationId: repo.organizationId,
        projectId: repo.projectId,
        action: `github.issues.${action}`,
        resourceType: "issue",
        resourceId: String(issue?.number ?? ""),
        metadata: {
          deliveryId,
          issueNumber: issue?.number ?? null,
          issueTitle: (issue?.title as string) ?? null,
          action,
        } as any,
        correlationId: deliveryId,
      },
    });
  }

  private async handleInstallation(deliveryId: string, payload: Record<string, unknown>): Promise<void> {
    const action = payload.action as string;
    const repos = (payload.repositories ?? []) as Array<Record<string, unknown>>;

    this.logger.log(`[${deliveryId}] Installation ${action}: ${repos.length} repos`);

    await this.prisma.auditEvent.create({
      data: {
        organizationId: "system",
        action: `github.installation.${action}`,
        resourceType: "installation",
        metadata: {
          deliveryId,
          action,
          repoCount: repos.length,
          repos: repos.map((r) => r.full_name as string ?? null),
        },
        correlationId: deliveryId,
      },
    });
  }
}
