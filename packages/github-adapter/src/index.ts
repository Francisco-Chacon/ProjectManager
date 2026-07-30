// ---------------------------------------------------------------------------
// InverAI — GitHub Adapter: Public API
// ---------------------------------------------------------------------------

export { GitHubAdapter, OctokitAdapter } from "./octokit.adapter";
export type { GitHubAdapterConfig, OctokitAdapterConfig } from "./octokit.adapter";

export { GitHubAppService } from "./github-app.service";

export { GitHubTokenResolver } from "./user-token-resolver";
export type { UserTokenSource } from "./user-token-resolver";

export {
  ALLOWED_PERMISSIONS,
  FORBIDDEN_ACTIONS,
  isBranchProtected,
  validateBranchName,
  isAllowedAction,
  assertNotProtected,
  assertAllowedAction,
  buildBranchName,
} from "./permissions";
export type { ForbiddenAction } from "./permissions";

export { buildPRBody } from "./pull-request.template";
export type {
  FileChange,
  TestResult,
  PRBodyData,
} from "./pull-request.template";
