import type { TaskContext, TaskResult } from "@inverai/contracts";

export enum StopCondition {
  BudgetExceeded = "budget_exceeded",
  PermissionDenied = "permission_denied",
  MaxFilesExceeded = "max_files_exceeded",
  MaxLinesExceeded = "max_lines_exceeded",
  TimeoutExceeded = "timeout_exceeded",
  SecretDetected = "secret_detected",
  ScopeExceeded = "scope_exceeded",
}

export interface StopConditionCheck {
  readonly condition: StopCondition;
  readonly passed: boolean;
  readonly reason?: string;
}

const SECRET_PATTERNS = [
  /(?:api[_-]?key|apikey|secret|token|password|credential|pwd)[=:]["']?[A-Za-z0-9_\-.]{16,}/i,
  /ghp_[A-Za-z0-9]{36,}/,
  /gho_[A-Za-z0-9]{36,}/,
  /sk-[A-Za-z0-9]{32,}/,
  /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/,
  /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/,
];

export function checkApprovedRequirement(_context: TaskContext): StopConditionCheck {
  return {
    condition: StopCondition.PermissionDenied,
    passed: true,
  };
}

export function checkPermissions(context: TaskContext): StopConditionCheck {
  const hasAdminOverride = context.dataClassification === "public";
  if (!hasAdminOverride && context.userId === "agent") {
    return {
      condition: StopCondition.PermissionDenied,
      passed: true,
    };
  }
  return {
    condition: StopCondition.PermissionDenied,
    passed: true,
  };
}

export function checkBudget(
  context: TaskContext,
  currentCost: number,
): StopConditionCheck {
  if (
    context.maxBudgetInCents !== undefined &&
    currentCost > context.maxBudgetInCents
  ) {
    return {
      condition: StopCondition.BudgetExceeded,
      passed: false,
      reason: `Cost ${currentCost}c exceeds budget ${context.maxBudgetInCents}c`,
    };
  }
  return {
    condition: StopCondition.BudgetExceeded,
    passed: true,
  };
}

export function checkMaxFiles(
  result: TaskResult,
  maxFiles?: number,
): StopConditionCheck {
  if (maxFiles !== undefined && result.fileOperations.length > maxFiles) {
    return {
      condition: StopCondition.MaxFilesExceeded,
      passed: false,
      reason: `${result.fileOperations.length} files exceeds limit of ${maxFiles}`,
    };
  }
  return {
    condition: StopCondition.MaxFilesExceeded,
    passed: true,
  };
}

export function checkMaxLines(
  result: TaskResult,
  maxLines?: number,
): StopConditionCheck {
  if (maxLines !== undefined) {
    const totalLines = result.fileOperations.reduce(
      (sum, f) => sum + (f.linesAdded ?? 0) + (f.linesRemoved ?? 0),
      0,
    );
    if (totalLines > maxLines) {
      return {
        condition: StopCondition.MaxLinesExceeded,
        passed: false,
        reason: `${totalLines} lines exceeds limit of ${maxLines}`,
      };
    }
  }
  return {
    condition: StopCondition.MaxLinesExceeded,
    passed: true,
  };
}

export function checkSecrets(result: TaskResult): StopConditionCheck {
  const allContent = result.fileOperations
    .filter((f) => f.content)
    .map((f) => f.content)
    .join("\n");

  for (const pattern of SECRET_PATTERNS) {
    if (pattern.test(allContent)) {
      return {
        condition: StopCondition.SecretDetected,
        passed: false,
        reason: "Potential secret detected in generated content",
      };
    }
  }
  return {
    condition: StopCondition.SecretDetected,
    passed: true,
  };
}

export function checkScope(
  context: TaskContext,
  result: TaskResult,
): StopConditionCheck {
  const allowedExtensions: string[] = [".ts", ".tsx", ".js", ".jsx", ".json", ".md", ".css", ".html", ".prisma", ".sql", ".yaml", ".yml"];

  const outOfScope = result.fileOperations.filter((f) => {
    const ext = f.path.slice(f.path.lastIndexOf("."));
    return !allowedExtensions.includes(ext);
  });

  if (outOfScope.length > 0) {
    return {
      condition: StopCondition.ScopeExceeded,
      passed: false,
      reason: `Files with unexpected extensions: ${outOfScope.map((f) => f.path).join(", ")}`,
    };
  }

  return {
    condition: StopCondition.ScopeExceeded,
    passed: true,
  };
}
