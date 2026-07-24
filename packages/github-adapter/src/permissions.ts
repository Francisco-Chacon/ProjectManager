// ---------------------------------------------------------------------------
// InverAI — GitHub Adapter: Permission enforcement
// Mirrors the GitHub App's minimal permission set.
// ---------------------------------------------------------------------------

export const ALLOWED_PERMISSIONS = {
  contents: "read",
  metadata: "read",
  pull_requests: "write",
  issues: "write",
} as const;

export const FORBIDDEN_ACTIONS = [
  "merge",
  "admin",
  "delete_branch",
  "push_to_protected",
  "manage_secrets",
  "manage_members",
  "manage_protection",
] as const;

export type ForbiddenAction = (typeof FORBIDDEN_ACTIONS)[number];

const PROTECTED_BRANCHES = new Set(["main", "master"]);

const BRANCH_NAME_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._/-]*[a-zA-Z0-9]$/;
const MAX_BRANCH_LENGTH = 250;

export function isBranchProtected(branch: string): boolean {
  const normalized = branch.replace(/^refs\/heads\//, "");
  return PROTECTED_BRANCHES.has(normalized);
}

export function validateBranchName(branch: string): void {
  const normalized = branch.replace(/^refs\/heads\//, "");

  if (PROTECTED_BRANCHES.has(normalized)) {
    throw new Error(
      `Branch "${normalized}" is protected. Cannot create branches on main/master.`,
    );
  }

  if (normalized.length === 0) {
    throw new Error("Branch name cannot be empty.");
  }

  if (normalized.length > MAX_BRANCH_LENGTH) {
    throw new Error(
      `Branch name exceeds ${MAX_BRANCH_LENGTH} characters (got ${normalized.length}).`,
    );
  }

  if (normalized.startsWith("/") || normalized.endsWith("/")) {
    throw new Error("Branch name cannot start or end with '/'.");
  }

  if (normalized.includes("..")) {
    throw new Error("Branch name cannot contain '..'.");
  }

  if (normalized.includes(" ")) {
    throw new Error("Branch name cannot contain spaces.");
  }

  if (normalized.endsWith(".lock")) {
    throw new Error("Branch name cannot end with '.lock'.");
  }

  if (!BRANCH_NAME_PATTERN.test(normalized)) {
    throw new Error(
      `Branch name "${normalized}" contains invalid characters.`,
    );
  }
}

export function isAllowedAction(action: string): boolean {
  return !(FORBIDDEN_ACTIONS as readonly string[]).includes(action);
}

export function assertNotProtected(branch: string): void {
  if (isBranchProtected(branch)) {
    throw new Error(
      `Operation refused: branch "${branch}" is protected. Agents cannot write to main/master.`,
    );
  }
}

export function assertAllowedAction(action: string): void {
  if (!isAllowedAction(action)) {
    throw new Error(
      `Operation refused: action "${action}" is forbidden for the GitHub App.`,
    );
  }
}

export function buildBranchName(taskId: string): string {
  const timestamp = new Date()
    .toISOString()
    .replace(/[-:T]/g, "")
    .slice(0, 14);
  return `agent/${taskId}/${timestamp}`;
}
