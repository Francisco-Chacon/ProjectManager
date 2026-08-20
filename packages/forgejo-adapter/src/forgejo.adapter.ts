// ---------------------------------------------------------------------------
// InverAI — ForgejoAdapter (POST-MVP — no requerido por spec para el piloto)
// Forgejo integration via REST API implementing GitHostingPort.
// Uses HTTP fetch with PAT or application token authentication.
// Tokens should be temporary, scoped, and only issued for authorized tasks.
// Se requiere ADR de justificación de negocio antes de habilitar en staging.
// ---------------------------------------------------------------------------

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

function asIso(s: string): ISODateTime {
  return s as ISODateTime;
}

function asIsoOr(s: string | null | undefined): ISODateTime | undefined {
  return s ? (s as ISODateTime) : undefined;
}

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

export interface ForgejoAdapterConfig {
  /** Base URL of the Forgejo instance (e.g. "https://git.forgejo.com") */
  readonly baseUrl: string;
  /** Personal Access Token or Application Token */
  readonly token: string;
}

// ---------------------------------------------------------------------------
// Forgejo API response types
// ---------------------------------------------------------------------------

interface ForgejoRef {
  ref: string;
  object: { sha: string; type: string };
}

interface ForgejoRepository {
  id: number;
  full_name: string;
  default_branch: string;
  html_url: string;
}

interface ForgejoPullRequest {
  id: number;
  number: number;
  title: string;
  body: string;
  state: string;
  merged: boolean;
  mergeable: boolean;
  draft: boolean;
  head: { ref: string; sha: string };
  base: { ref: string; sha: string };
  user: { login: string; email?: string } | null;
  created_at: string;
  updated_at: string;
  merged_at: string | null;
  requested_reviewers?: Array<{ login: string }> | null;
  labels: Array<string | { name?: string }>;
  html_url: string;
}

interface ForgejoIssue {
  id: number;
  number: number;
  title: string;
  body: string;
  state: string;
  user: { login: string; email?: string } | null;
  created_at: string;
  updated_at: string;
  closed_at: string | null;
  labels: Array<string | { name?: string }>;
  assignees?: Array<{ login: string }> | null;
  html_url: string;
  pull_request?: unknown;
}

interface ForgejoComment {
  id: number;
  body: string;
  user: { login: string } | null;
  created_at: string;
  updated_at: string;
}

interface ForgejoStatus {
  id: number;
  state: string;
  context: string;
  description: string;
  target_url: string;
  created_at: string;
  updated_at: string;
}

interface ForgejoCombinedStatus {
  state: string;
  statuses: ForgejoStatus[];
}

interface ForgejoBlobResponse {
  sha: string;
}

interface ForgejoTreeResponse {
  sha: string;
}

interface ForgejoCommitResponse {
  sha: string;
  author: { name: string; email: string; date: string };
  committer: { name: string; email: string; date: string };
  message: string;
  html_url: string;
  files?: Array<{
    filename: string;
    additions: number;
    deletions: number;
  }>;
  stats?: { additions: number; deletions: number };
}

// ---------------------------------------------------------------------------
// ForgejoAdapter
// ---------------------------------------------------------------------------

export class ForgejoAdapter implements GitHostingPort {
  private readonly baseUrl: string;
  private readonly token: string;

  constructor(config: ForgejoAdapterConfig) {
    if (!config.baseUrl || config.baseUrl.length === 0) {
      throw new Error(
        "[ForgejoAdapter] FORGEJO_URL is required. Provide it via config or env variable.",
      );
    }
    if (!config.token || config.token.length === 0) {
      throw new Error(
        "[ForgejoAdapter] FORGEJO_TOKEN is required. Provide it via config or env variable.",
      );
    }
    this.baseUrl = config.baseUrl.trim().replace(/\/+$/, "");
    this.token = config.token.trim();
  }

  // -----------------------------------------------------------------------
  // HTTP helpers
  // -----------------------------------------------------------------------

  private apiUrl(path: string): string {
    return `${this.baseUrl}/api/v1${path}`;
  }

  private authHeaders(): Record<string, string> {
    return {
      Authorization: `token ${this.token}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    };
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<T> {
    const url = this.apiUrl(path);
    const options: RequestInit = {
      method,
      headers: this.authHeaders(),
    };
    if (body !== undefined) {
      options.body = JSON.stringify(body);
    }
    const response = await fetch(url, options);
    if (!response.ok) {
      const text = await response.text().catch(() => "");
      throw new Error(
        `Forgejo API ${method} ${path} returned ${response.status}: ${text.slice(0, 300)}`,
      );
    }
    if (response.status === 204) {
      return undefined as T;
    }
    return (await response.json()) as T;
  }

  private async get<T>(path: string): Promise<T> {
    return this.request<T>("GET", path);
  }

  private async post<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>("POST", path, body);
  }

  private async patch<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>("PATCH", path, body);
  }

  private success<T>(value: T): Result<T> {
    return { ok: true, value };
  }

  private failure<T>(error: unknown): Result<T> {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, error: new AppError("FORGEJO_FAILURE", message) };
  }

  private foldLabel(
    label: string | { name?: string },
  ): string {
    return typeof label === "string" ? label : (label.name ?? "");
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
      const [rawBranches, repoData] = await Promise.all([
        this.get<Array<{ name: string; commit: { id: string } }>>(
          `/repos/${owner}/${repo}/branches`,
        ),
        this.get<ForgejoRepository>(`/repos/${owner}/${repo}`),
      ]);

      const result: BranchInfo[] = rawBranches.map((b) => ({
        name: b.name,
        sha: b.commit.id,
        baseRef: repoData.default_branch,
        isDefault: b.name === repoData.default_branch,
        isProtected: false,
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
      const branchInfo = await this.get<{ name: string; commit: { id: string } }>(
        `/repos/${owner}/${repo}/branches/${encodeURIComponent(branch)}`,
      );
      if (!branchInfo?.commit?.id) {
        return this.failure(new Error(
          `No se pudo obtener el SHA de la rama '${branch}' en ${owner}/${repo}. La rama podría no existir.`
        ));
      }
      return this.success(branchInfo.commit.id);
    } catch (error) {
      return this.failure(error);
    }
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
      const branchName = branch.replace(/^refs\/heads\//, "");
      const ref = `refs/heads/${branchName}`;

      const created = await this.post<ForgejoRef>(
        `/repos/${owner}/${repo}/git/refs`,
        { ref, sha: baseSha },
      );

      const repoData = await this.get<ForgejoRepository>(
        `/repos/${owner}/${repo}`,
      );

      return this.success<BranchInfo>({
        name: branchName,
        sha: created.object.sha,
        baseRef: baseSha,
        isDefault: repoData.default_branch === branchName,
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
      const branchName = branch.replace(/^refs\/heads\//, "");

      const currentRef = await this.get<ForgejoRef>(
        `/repos/${owner}/${repo}/git/refs/heads/${branchName}`,
      );
      const parentSha = currentRef.object.sha;

      const treeItems: Array<{
        path: string;
        mode: string;
        type: string;
        sha: string;
      }> = [];

      for (const [path, content] of files) {
        const blob = await this.post<ForgejoBlobResponse>(
          `/repos/${owner}/${repo}/git/blobs`,
          { content: Buffer.from(content, "utf-8").toString("base64"), encoding: "base64" },
        );
        treeItems.push({
          path,
          mode: "100644",
          type: "blob",
          sha: blob.sha,
        });
      }

      const tree = await this.post<ForgejoTreeResponse>(
        `/repos/${owner}/${repo}/git/trees`,
        { base_tree: parentSha, tree: treeItems },
      );

      const commit = await this.post<ForgejoCommitResponse>(
        `/repos/${owner}/${repo}/git/commits`,
        {
          message,
          author: {
            name: author.name,
            email: author.email,
            date: new Date().toISOString(),
          },
          parents: [parentSha],
          tree: tree.sha,
          signoff: false,
        },
      );

      await this.patch(
        `/repos/${owner}/${repo}/git/refs/heads/${branchName}`,
        { sha: commit.sha, force: false },
      );

      const createdCommit = await this.get<ForgejoCommitResponse>(
        `/repos/${owner}/${repo}/git/commits/${commit.sha}`,
      );

      const changedFiles: string[] = [];
      let additions = 0;
      let deletions = 0;

      if (createdCommit.files) {
        for (const f of createdCommit.files) {
          changedFiles.push(f.filename ?? "");
          additions += f.additions ?? 0;
          deletions += f.deletions ?? 0;
        }
      }
      if (createdCommit.stats) {
        additions = createdCommit.stats.additions ?? additions;
        deletions = createdCommit.stats.deletions ?? deletions;
      }

      return this.success<CommitInfo>({
        sha: commit.sha,
        message,
        author,
        branch: branchName,
        createdAt: asIso(createdCommit.author?.date ?? new Date().toISOString()),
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
      const repoData = await this.get<ForgejoRepository>(
        `/repos/${owner}/${repo}`,
      );

      const pr = await this.post<ForgejoPullRequest>(
        `/repos/${owner}/${repo}/pulls`,
        {
          title: options.title,
          body: options.body,
          head: options.sourceBranch,
          base: options.targetBranch ?? repoData.default_branch,
          draft: options.draft ?? false,
        },
      );

      if (options.reviewers && options.reviewers.length > 0) {
        // Forgejo/Gitea reviewers are assigned via labels or explicit API
        this.post(
          `/repos/${owner}/${repo}/pulls/${pr.number}/requested_reviewers`,
          { reviewers: options.reviewers },
        ).catch(() => {
          // Non-blocking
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
      const pr = await this.get<ForgejoPullRequest>(
        `/repos/${owner}/${repo}/pulls/${prNumber}`,
      );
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
      const issue = await this.post<ForgejoIssue>(
        `/repos/${owner}/${repo}/issues`,
        {
          title: options.title,
          body: options.body,
          labels: options.labels ?? [],
          assignees: options.assignees ?? [],
        },
      );

      return this.success<IssueInfo>({
        id: issue.id,
        number: issue.number,
        title: issue.title,
        body: issue.body ?? "",
        status: issue.state === "open" ? "open" : "closed",
        author: {
          name: issue.user?.login ?? "inverai-agent",
          email: issue.user?.email ?? `${issue.user?.login ?? "agent"}@forgejo.local`,
        },
        createdAt: asIso(issue.created_at),
        updatedAt: asIso(issue.updated_at),
        closedAt: issue.closed_at ? asIso(issue.closed_at) : undefined,
        labels: issue.labels.map(this.foldLabel),
        assignees: issue.assignees?.map((a) => a?.login ?? "").filter(Boolean) ?? [],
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
      const issue = await this.get<ForgejoIssue>(
        `/repos/${owner}/${repo}/issues/${issueNumber}`,
      );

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
          email: issue.user?.email ?? `${issue.user?.login ?? "unknown"}@forgejo.local`,
        },
        createdAt: asIso(issue.created_at),
        updatedAt: asIso(issue.updated_at),
        closedAt: issue.closed_at ? asIso(issue.closed_at) : undefined,
        labels: issue.labels.map(this.foldLabel),
        assignees: issue.assignees?.map((a) => a?.login ?? "").filter(Boolean) ?? [],
        htmlUrl: issue.html_url,
      });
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
      const comment = await this.post<ForgejoComment>(
        `/repos/${owner}/${repo}/issues/${prNumber}/comments`,
        { body },
      );

      return this.success<CommentInfo>({
        id: comment.id,
        body: comment.body ?? "",
        author: {
          name: comment.user?.login ?? "inverai-agent",
          email: `${comment.user?.login ?? "agent"}@forgejo.local`,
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
      const pr = await this.get<ForgejoPullRequest>(
        `/repos/${owner}/${repo}/pulls/${prNumber}`,
      );

      const headSha = pr.head.sha;

      let combined: ForgejoCombinedStatus;
      try {
        combined = await this.get<ForgejoCombinedStatus>(
          `/repos/${owner}/${repo}/commits/${headSha}/status`,
        );
      } catch {
        const individual = await this.get<ForgejoStatus[]>(
          `/repos/${owner}/${repo}/statuses/${headSha}`,
        );
        combined = { state: "pending", statuses: individual };
      }

      const runs: CheckRunInfo[] = combined.statuses.map((s, idx) => ({
        id: s.id || idx + 1,
        name: s.context ?? s.description ?? "check",
        status: "completed" as const,
        conclusion: mapStatusToConclusion(s.state),
        htmlUrl: s.target_url ?? "",
        startedAt: asIsoOr(s.created_at),
        completedAt: asIsoOr(s.updated_at),
      }));

      const totalChecks = runs.length;
      const passedChecks = runs.filter(
        (r) => r.conclusion === "success" || r.conclusion === "neutral",
      ).length;
      const failedChecks = runs.filter(
        (r) =>
          r.conclusion === "failure" ||
          r.conclusion === "timed_out" ||
          r.conclusion === "action_required",
      ).length;
      const pendingChecks = runs.filter(
        (r) => r.conclusion === null,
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
      const expiresAt = new Date(Date.now() + 55 * 60 * 1000);
      const cloneUrl = `${this.baseUrl}/${owner}/${repo}.git`.replace(
        "://",
        `://forgejo:${this.token}@`,
      );

      return this.success<CloneCredentials>({
        token: this.token,
        cloneUrl,
        expiresAt: asIso(expiresAt.toISOString()),
      });
    } catch (error) {
      return this.failure(error);
    }
  }

  // -----------------------------------------------------------------------
  // Private helpers
  // -----------------------------------------------------------------------

  private buildPullRequestInfo(pr: ForgejoPullRequest): Result<PullRequestInfo> {
    const reviewers: string[] =
      pr.requested_reviewers
        ?.filter((r): r is { login: string } => r !== null && r !== undefined)
        .map((r) => r.login) ?? [];

    const labels: string[] = pr.labels.map(this.foldLabel);

    let status: PullRequestInfo["status"] = "open";
    if (pr.merged || pr.merged_at) {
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
        email: pr.user?.email ?? `${pr.user?.login ?? "agent"}@forgejo.local`,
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
}

function mapStatusToConclusion(
  state: string,
): CheckRunInfo["conclusion"] {
  switch (state) {
    case "success":
      return "success";
    case "failure":
    case "error":
      return "failure";
    case "pending":
      return null;
    default:
      return null;
  }
}
