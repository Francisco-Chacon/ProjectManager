export const DEFAULT_ALLOWED_COMMANDS: readonly string[] = [
  "npm",
  "npx",
  "node",
  "tsc",
  "tsx",
  "git",
  "pnpm",
  "yarn",
  "ls",
  "cat",
  "grep",
  "find",
  "mkdir",
  "cp",
  "mv",
  "rm",
  "python",
  "python3",
  "pip",
  "pip3",
  "echo",
  "pwd",
  "which",
  "env",
  "prettier",
  "eslint",
  "jest",
  "vitest",
  "playwright",
] as const;

const COMMAND_INJECTION_PATTERN = /[;&|`$(){}[\]!#~<>'"]/;

export function validateCommand(
  command: string,
  allowedCommands: readonly string[],
): boolean {
  if (!command || typeof command !== "string") return false;
  if (command.length > 256) return false;

  const trimmed = command.trim();
  if (trimmed.length === 0) return false;

  if (COMMAND_INJECTION_PATTERN.test(trimmed)) return false;

  const baseCommand = trimmed.split(/\s+/)[0]!;
  const binaryName = baseCommand.split("/").pop()!;

  return allowedCommands.some(
    (allowed) => allowed === baseCommand || allowed === binaryName,
  );
}

export function sanitizeCommand(command: string): string {
  return command.replace(/[;&|`$(){}[\]!#~<>'"]/g, "").trim();
}
