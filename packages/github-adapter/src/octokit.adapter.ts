// ---------------------------------------------------------------------------
// InverAI — GitHubAdapter
// GitHub integration via Octokit (GitHub App) implementing GitHostingPort.
// Uses @octokit/auth-app for JWT-based App authentication.
// Installation tokens are short-lived and scoped per repository.
// ---------------------------------------------------------------------------

import { Octokit } from "octokit";
import { createAppAuth } from "@octokit/auth-app";
import type {
  BranchInfo,
  ChecksStatus,
  CheckRunInfo,
  CloneCredentials,
  CloneOptions,
  CommentInfo,
  CommitAuthor,
  CommitInfo,
  CorrelationId,
  CreateIssueOptions,
  CreatePullRequestOptions,
  GitHostingPort,
  ISODateTime,
  IssueInfo,
  PullRequestInfo,
  Result,
} from "@inverai/contracts";
import { AppError } from "@inverai/contracts";
import { GitHubAppService } from "./github-app.service";
import { GitHubTokenResolver } from "./user-token-resolver";
import {
  assertNotProtected,
  validateBranchName,
  buildBranchName,
} from "./permissions";

const TOKEN_TTL_MS = 55 * 60 * 1000;

function asIso(s: string): ISODateTime {
  return s as ISODateTime;
}

export interface GitHubAdapterConfig {
  readonly appId: string;
  readonly privateKey: string;
  readonly clientId?: string;
  readonly clientSecret?: string;
}

export class GitHubAdapter implements GitHostingPort {
  private readonly octokit: Octokit;
  private readonly tokenService: GitHubAppService;
  private tokenResolver: GitHubTokenResolver | null = null;
  private currentUserId: string | undefined;

  constructor(config: GitHubAdapterConfig) {
    if (!config.appId || config.appId.length === 0) {
      throw new Error(
        "[GitHubAdapter] GITHUB_APP_ID is required. Provide it via config or the GITHUB_APP_ID env variable.",
      );
    }
    if (!config.privateKey || config.privateKey.length === 0) {
      throw new Error(
        "[GitHubAdapter] GITHUB_APP_PRIVATE_KEY is required. Provide it via config or the GITHUB_APP_PRIVATE_KEY env variable.",
      );
    }

    this.octokit = new Octokit({
      authStrategy: createAppAuth,
      auth: {
        appId: config.appId,
        privateKey: config.privateKey,
        clientId: config.clientId,
        clientSecret: config.clientSecret,
      },
    });

    this.tokenService = new GitHubAppService();
  }

  /** Injecta el resolver de tokens por usuario */
  setTokenResolver(resolver: GitHubTokenResolver): void {
    this.tokenResolver = resolver;
  }

  /** Establece el usuario actual para que las operaciones usen su PAT */
  setCurrentUser(userId: string | undefined): void {
    this.currentUserId = userId;
  }

  // -----------------------------------------------------------------------
  // Private helpers
  // -----------------------------------------------------------------------

  private async getInstallationOctokit(
    owner: string,
    repo: string,
  ): Promise<Octokit> {
    // Prioridad: token del usuario > GitHub App installation token
    if (this.tokenResolver && this.currentUserId) {
      const resolved = await this.tokenResolver.resolve(this.currentUserId);
      if (resolved && resolved.source === "user") {
        return new Octokit({ auth: resolved.token });
      }
    }

    const cached = this.tokenService.get(owner, repo);
    if (cached) {
      return new Octokit({ auth: cached });
    }

    const { data: installation } =
      await this.octokit.rest.apps.getRepoInstallation({ owner, repo });

    const { data: tokenResponse } =
      await this.octokit.rest.apps.createInstallationAccessToken({
        installation_id: installation.id,
        repositories: [`${owner}/${repo}`],
      });

    const expiresAt = new Date(tokenResponse.expires_at);
    this.tokenService.set(owner, repo, tokenResponse.token, expiresAt);

    return new Octokit({ auth: tokenResponse.token });
  }

  private async getInstallationToken(
    owner: string,
    repo: string,
  ): Promise<{ token: string; expiresAt: Date }> {
    const cached = this.tokenService.get(owner, repo);
    if (cached) {
      const exp = this.tokenService.getExpiration(owner, repo);
      return {
        token: cached,
        expiresAt: exp ?? new Date(Date.now() + TOKEN_TTL_MS),
      };
    }

    const { data: installation } =
      await this.octokit.rest.apps.getRepoInstallation({ owner, repo });

    const { data: tokenResponse } =
      await this.octokit.rest.apps.createInstallationAccessToken({
        installation_id: installation.id,
        repositories: [`${owner}/${repo}`],
      });

    const expiresAt = new Date(tokenResponse.expires_at);
    this.tokenService.set(owner, repo, tokenResponse.token, expiresAt);

    return { token: tokenResponse.token, expiresAt };
  }

  private success<T>(value: T): Result<T> {
    return { ok: true, value };
  }

  private failure<T>(error: unknown): Result<T> {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, error: new AppError("GITHUB_FAILURE", message) };
  }

  private foldLabel(
    label: string | { name?: string; id?: number },
  ): string {
    return typeof label === "string" ? label : (label.name ?? "");
  }

  // -----------------------------------------------------------------------
  // GitHostingPort — createBranch
  // -----------------------------------------------------------------------

  async createBranch(
    owner: string,
    repo: string,
    branch: string,
    baseSha: string,
    _correlationId: CorrelationId,
  ): Promise<Result<BranchInfo>> {
    try {
      validateBranchName(branch);
      assertNotProtected(branch);

      const octo = await this.getInstallationOctokit(owner, repo);

      const ref = `refs/heads/${branch.replace(/^refs\/heads\//, "")}`;

      const { data: createdRef } = await octo.rest.git.createRef({
        owner,
        repo,
        ref,
        sha: baseSha,
      });

      const { data: repoData } = await octo.rest.repos.get({ owner, repo });

      return this.success<BranchInfo>({
        name: branch,
        sha: createdRef.object.sha,
        baseRef: baseSha,
        isDefault: repoData.default_branch === branch,
        isProtected: false,
      });
    } catch (error) {
      return this.failure(error);
    }
  }

  // -----------------------------------------------------------------------
  // GitHostingPort — createCommit
  // -----------------------------------------------------------------------

  async createCommit(
    owner: string,
    repo: string,
    branch: string,
    message: string,
    files: ReadonlyMap<string, string>,
    author: CommitAuthor,
    _correlationId: CorrelationId,
  ): Promise<Result<CommitInfo>> {
    try {
      assertNotProtected(branch);

      const octo = await this.getInstallationOctokit(owner, repo);
      const ref = `heads/${branch.replace(/^refs\/heads\//, "")}`;

      const { data: currentRef } = await octo.rest.git.getRef({
        owner,
        repo,
        ref,
      });

      const parentSha = currentRef.object.sha;

      const treeItems: Array<{
        path: string;
        mode: "100644";
        type: "blob";
        sha: string;
      }> = [];

      for (const [path, content] of files) {
        const contentBase64 = Buffer.from(content, "utf-8").toString(
          "base64",
        );

        const { data: blob } = await octo.rest.git.createBlob({
          owner,
          repo,
          content: contentBase64,
          encoding: "base64",
        });

        treeItems.push({
          path,
          mode: "100644",
          type: "blob",
          sha: blob.sha,
        });
      }

      const { data: tree } = await octo.rest.git.createTree({
        owner,
        repo,
        base_tree: parentSha,
        tree: treeItems,
      });

      const { data: commit } = await octo.rest.git.createCommit({
        owner,
        repo,
        message,
        tree: tree.sha,
        parents: [parentSha],
        author: {
          name: author.name,
          email: author.email,
        },
        committer: {
          name: author.name,
          email: author.email,
        },
      });

      await octo.rest.git.updateRef({
        owner,
        repo,
        ref,
        sha: commit.sha,
        force: false,
      });

      const { data: fullCommit } = await octo.rest.repos.getCommit({
        owner,
        repo,
        ref: commit.sha,
      });

      const changedFiles: string[] = [];
      let additions = 0;
      let deletions = 0;

      if (fullCommit.files) {
        for (const f of fullCommit.files) {
          changedFiles.push(f.filename ?? "");
          additions += f.additions ?? 0;
          deletions += f.deletions ?? 0;
        }
      }

      if (fullCommit.stats) {
        additions = fullCommit.stats.additions ?? additions;
        deletions = fullCommit.stats.deletions ?? deletions;
      }

      return this.success<CommitInfo>({
        sha: commit.sha,
        message,
        author,
        branch,
        createdAt: asIso(
          fullCommit.commit.author?.date ?? new Date().toISOString(),
        ),
        files: changedFiles,
        additions,
        deletions,
      });
    } catch (error) {
      return this.failure(error);
    }
  }

  // -----------------------------------------------------------------------
  // GitHostingPort — createPullRequest
  // -----------------------------------------------------------------------

  async createPullRequest(
    owner: string,
    repo: string,
    options: CreatePullRequestOptions,
    _correlationId: CorrelationId,
  ): Promise<Result<PullRequestInfo>> {
    try {
      const octo = await this.getInstallationOctokit(owner, repo);

      const { data: repoData } = await octo.rest.repos.get({ owner, repo });
      const targetBranch = options.targetBranch ?? repoData.default_branch;

      const sourceRef = `refs/heads/${options.sourceBranch.replace(/^refs\/heads\//, "")}`;

      const { data: pr } = await octo.rest.pulls.create({
        owner,
        repo,
        title: options.title,
        body: options.body,
        head: sourceRef,
        base: targetBranch,
        draft: options.draft ?? false,
      });

      if (options.reviewers && options.reviewers.length > 0) {
        await octo.rest.pulls.requestReviewers({
          owner,
          repo,
          pull_number: pr.number,
          reviewers: options.reviewers,
        }).catch(() => {
          // Non-blocking: reviewers may not be collaborators
        });
      }

      if (options.labels && options.labels.length > 0) {
        await octo.rest.issues.addLabels({
          owner,
          repo,
          issue_number: pr.number,
          labels: options.labels,
        }).catch(() => {
          // Non-blocking: labels may not exist
        });
      }

      return this.buildPullRequestInfo(pr);
    } catch (error) {
      return this.failure(error);
    }
  }

  // -----------------------------------------------------------------------
  // GitHostingPort — getPullRequest
  // -----------------------------------------------------------------------

  async getPullRequest(
    owner: string,
    repo: string,
    prNumber: number,
    _correlationId: CorrelationId,
  ): Promise<Result<PullRequestInfo>> {
    try {
      const octo = await this.getInstallationOctokit(owner, repo);

      const { data: pr } = await octo.rest.pulls.get({
        owner,
        repo,
        pull_number: prNumber,
      });

      return this.buildPullRequestInfo(pr);
    } catch (error) {
      return this.failure(error);
    }
  }

  // -----------------------------------------------------------------------
  // GitHostingPort — createIssue
  // -----------------------------------------------------------------------

  async createIssue(
    owner: string,
    repo: string,
    options: CreateIssueOptions,
    _correlationId: CorrelationId,
  ): Promise<Result<IssueInfo>> {
    try {
      const octo = await this.getInstallationOctokit(owner, repo);

      const { data: issue } = await octo.rest.issues.create({
        owner,
        repo,
        title: options.title,
        body: options.body,
        labels: options.labels,
        assignees: options.assignees,
      });

      return this.success<IssueInfo>({
        id: issue.id,
        number: issue.number,
        title: issue.title,
        body: issue.body ?? "",
        status: issue.state === "open" ? "open" : "closed",
        author: {
          name: issue.user?.login ?? "inverai-agent",
          email: `${issue.user?.login ?? "agent"}@users.noreply.github.com`,
        },
        createdAt: asIso(issue.created_at),
        updatedAt: asIso(issue.updated_at),
        closedAt: issue.closed_at ? asIso(issue.closed_at) : undefined,
        labels: issue.labels.map(this.foldLabel),
        assignees:
          issue.assignees?.map((a) => a?.login ?? "").filter(Boolean) ?? [],
        htmlUrl: issue.html_url,
      });
    } catch (error) {
      return this.failure(error);
    }
  }

  // -----------------------------------------------------------------------
  // GitHostingPort — getIssue
  // -----------------------------------------------------------------------

  async getIssue(
    owner: string,
    repo: string,
    issueNumber: number,
    _correlationId: CorrelationId,
  ): Promise<Result<IssueInfo>> {
    try {
      const octo = await this.getInstallationOctokit(owner, repo);

      const { data: issue } = await octo.rest.issues.get({
        owner,
        repo,
        issue_number: issueNumber,
      });

      if (issue.pull_request) {
        return this.failure(
          new Error(`#${issueNumber} is a pull request, not an issue.`),
        );
      }

      return this.success<IssueInfo>({
        id: issue.id,
        number: issue.number,
        title: issue.title,
        body: issue.body ?? "",
        status: issue.state === "open" ? "open" : "closed",
        author: {
          name: issue.user?.login ?? "unknown",
          email: `${issue.user?.login ?? "unknown"}@users.noreply.github.com`,
        },
        createdAt: asIso(issue.created_at),
        updatedAt: asIso(issue.updated_at),
        closedAt: issue.closed_at ? asIso(issue.closed_at) : undefined,
        labels: issue.labels.map(this.foldLabel),
        assignees:
          issue.assignees?.map((a) => a?.login ?? "").filter(Boolean) ?? [],
        htmlUrl: issue.html_url,
      });
    } catch (error) {
      return this.failure(error);
    }
  }

  // -----------------------------------------------------------------------
  // GitHostingPort — searchIssues
  // -----------------------------------------------------------------------

  async searchIssues(
    owner: string,
    repo: string,
    query: string | undefined,
    _correlationId: CorrelationId,
  ): Promise<Result<IssueInfo[]>> {
    try {
      const octo = await this.getInstallationOctokit(owner, repo);

      const { data: issues } = await octo.rest.issues.list({
        owner,
        repo,
        state: "open",
        per_page: 20,
        sort: "updated",
        direction: "desc",
      });

      const filtered = (issues ?? [])
        .filter((i) => !i.pull_request) // excluye PRs
        .filter((i) => {
          if (!query) return true;
          const q = query.toLowerCase();
          return (
            String(i.number).includes(query) ||
            (i.title ?? "").toLowerCase().includes(q) ||
            (i.body ?? "").toLowerCase().includes(q)
          );
        })
        .map((issue) => ({
          id: issue.id,
          number: issue.number,
          title: issue.title,
          body: issue.body ?? "",
          status: issue.state === "open" ? ("open" as const) : ("closed" as const),
          author: {
            name: issue.user?.login ?? "unknown",
            email: `${issue.user?.login ?? "unknown"}@users.noreply.github.com`,
          },
          createdAt: asIso(issue.created_at),
          updatedAt: asIso(issue.updated_at),
          closedAt: issue.closed_at ? asIso(issue.closed_at) : undefined,
          labels: issue.labels.map(this.foldLabel),
          assignees: issue.assignees?.map((a) => a?.login ?? "").filter(Boolean) ?? [],
          htmlUrl: issue.html_url,
        }));

      return this.success<IssueInfo[]>(filtered.slice(0, 15));
    } catch (error) {
      return this.failure(error);
    }
  }

  // -----------------------------------------------------------------------
  // GitHostingPort — createComment
  // -----------------------------------------------------------------------

  async createComment(
    owner: string,
    repo: string,
    prNumber: number,
    body: string,
    _correlationId: CorrelationId,
  ): Promise<Result<CommentInfo>> {
    try {
      const octo = await this.getInstallationOctokit(owner, repo);

      const { data: comment } = await octo.rest.issues.createComment({
        owner,
        repo,
        issue_number: prNumber,
        body,
      });

      return this.success<CommentInfo>({
        id: comment.id,
        body: comment.body ?? "",
        author: {
          name: comment.user?.login ?? "inverai-agent",
          email: `${comment.user?.login ?? "agent"}@users.noreply.github.com`,
        },
        createdAt: asIso(comment.created_at),
        updatedAt: asIso(comment.updated_at),
      });
    } catch (error) {
      return this.failure(error);
    }
  }

  // -----------------------------------------------------------------------
  // GitHostingPort — getChecksStatus
  // -----------------------------------------------------------------------

  async getChecksStatus(
    owner: string,
    repo: string,
    prNumber: number,
    _correlationId: CorrelationId,
  ): Promise<Result<ChecksStatus>> {
    try {
      const octo = await this.getInstallationOctokit(owner, repo);

      const { data: pr } = await octo.rest.pulls.get({
        owner,
        repo,
        pull_number: prNumber,
      });

      const headSha = pr.head.sha;

      const { data: checkRuns } = await octo.rest.checks.listForRef({
        owner,
        repo,
        ref: headSha,
      });

      const runs: CheckRunInfo[] = checkRuns.check_runs.map((cr) => ({
        id: cr.id,
        name: cr.name,
        status:
          cr.status === "queued"
            ? "queued"
            : cr.status === "in_progress"
              ? "in_progress"
              : "completed",
        conclusion: cr.conclusion ?? null,
        htmlUrl: cr.html_url ?? "",
        startedAt: cr.started_at ? asIso(cr.started_at) : undefined,
        completedAt: cr.completed_at ? asIso(cr.completed_at) : undefined,
      }));

      const totalChecks = runs.length;
      const passedChecks = runs.filter(
        (r) =>
          r.conclusion === "success" || r.conclusion === "neutral",
      ).length;
      const failedChecks = runs.filter(
        (r) =>
          r.conclusion === "failure" ||
          r.conclusion === "timed_out" ||
          r.conclusion === "action_required",
      ).length;
      const pendingChecks = runs.filter(
        (r) => r.status !== "completed" || r.conclusion === null,
      ).length;

      return this.success<ChecksStatus>({
        totalChecks,
        passedChecks,
        failedChecks,
        pendingChecks,
        runs,
      });
    } catch (error) {
      return this.failure(error);
    }
  }

  // -----------------------------------------------------------------------
  // GitHostingPort — cloneRepository
  // -----------------------------------------------------------------------

  async cloneRepository(
    owner: string,
    repo: string,
    _options: CloneOptions,
    _correlationId: CorrelationId,
  ): Promise<Result<CloneCredentials>> {
    try {
      const { token, expiresAt } =
        await this.getInstallationToken(owner, repo);
      const cloneUrl = `https://x-access-token:${token}@github.com/${owner}/${repo}.git`;

      return this.success<CloneCredentials>({
        token,
        cloneUrl,
        expiresAt: asIso(expiresAt.toISOString()),
      });
    } catch (error) {
      return this.failure(error);
    }
  }

  // -----------------------------------------------------------------------
  // Public helpers
  // -----------------------------------------------------------------------

  getTokenService(): GitHubAppService {
    return this.tokenService;
  }

  buildBranchName(taskId: string): string {
    return buildBranchName(taskId);
  }

  // -----------------------------------------------------------------------
  // Private: Pull Request info builder
  // -----------------------------------------------------------------------

  private buildPullRequestInfo(
    pr: {
      id: number;
      number: number;
      title: string;
      body: string | null;
      state: string;
      head: { ref: string };
      base: { ref: string };
      user: { login: string } | null;
      created_at: string;
      updated_at: string;
      merged_at: string | null;
      requested_reviewers?: Array<{ login: string } | null> | null;
      labels: Array<string | { name?: string; id?: number }>;
      html_url: string;
      mergeable: boolean | null;
      draft?: boolean;
    },
  ): Result<PullRequestInfo> {
    const reviewers: string[] =
      pr.requested_reviewers
        ?.filter(
          (r): r is { login: string } =>
            r !== null && r !== undefined,
        )
        .map((r) => r.login) ?? [];

    const labels: string[] = pr.labels.map(this.foldLabel);

    let status: PullRequestInfo["status"] = "open";
    if (pr.merged_at) {
      status = "merged";
    } else if (pr.state === "closed") {
      status = "closed";
    } else if (pr.draft) {
      status = "draft";
    }

    return this.success<PullRequestInfo>({
      id: pr.id,
      number: pr.number,
      title: pr.title,
      body: pr.body ?? "",
      status,
      sourceBranch: pr.head.ref,
      targetBranch: pr.base.ref,
      author: {
        name: pr.user?.login ?? "inverai-agent",
        email: `${pr.user?.login ?? "agent"}@users.noreply.github.com`,
      },
      createdAt: asIso(pr.created_at),
      updatedAt: asIso(pr.updated_at),
      mergedAt: pr.merged_at ? asIso(pr.merged_at) : undefined,
      reviewers,
      labels,
      htmlUrl: pr.html_url,
      checksPassed: false,
      hasApproval: false,
      isMergeable: pr.mergeable ?? false,
    });
  }

  // -----------------------------------------------------------------------
  // GitHostingPort — listBranches
  // -----------------------------------------------------------------------

  async listBranches(
    owner: string,
    repo: string,
    _correlationId: CorrelationId,
  ): Promise<Result<BranchInfo[]>> {
    try {
      const octo = await this.getInstallationOctokit(owner, repo);

      const [{ data: branches }, { data: repoData }] = await Promise.all([
        octo.rest.repos.listBranches({ owner, repo, per_page: 100 }),
        octo.rest.repos.get({ owner, repo }),
      ]);

      const result: BranchInfo[] = branches.map((b) => ({
        name: b.name,
        sha: b.commit.sha,
        baseRef: repoData.default_branch,
        isDefault: b.name === repoData.default_branch,
        isProtected: b.protected,
      }));

      return this.success(result);
    } catch (error) {
      return this.failure(error);
    }
  }

  // -----------------------------------------------------------------------
  // GitHostingPort — getBranchSha
  // -----------------------------------------------------------------------

  async getBranchSha(
    owner: string,
    repo: string,
    branch: string,
    _correlationId: CorrelationId,
  ): Promise<Result<string>> {
    try {
      const octo = await this.getInstallationOctokit(owner, repo);
      const { data: ref } = await octo.rest.git.getRef({
        owner,
        repo,
        ref: `heads/${branch}`,
      });
      return this.success(ref.object.sha);
    } catch (error) {
      return this.failure(error);
    }
  }
}

// ---------------------------------------------------------------------------
// Backward-compatible aliases (deprecated — prefer GitHubAdapter)
// ---------------------------------------------------------------------------

/** @deprecated Use GitHubAdapter instead. Renamed for GitHostingPort multi-provider support. */
export const OctokitAdapter = GitHubAdapter;
/** @deprecated Use GitHubAdapterConfig instead. */
export type OctokitAdapterConfig = GitHubAdapterConfig;
