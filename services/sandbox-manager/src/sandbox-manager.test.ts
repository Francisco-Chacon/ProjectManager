import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { DEFAULT_ALLOWED_COMMANDS, validateCommand, sanitizeCommand } from "./command-allowlist";
import { SandboxLimitTracker } from "./sandbox-limits";
import type { SandboxLimits } from "@inverai/contracts";

const lenientLimits: SandboxLimits = {
  maxCpuCores: 1, maxMemoryMb: 2048, maxDiskMb: 10240, maxProcesses: 64,
  maxTimeoutSeconds: 1800, maxFilesToModify: 500, maxLinesToModify: 10000,
};

void describe("command-allowlist", () => {
  void it("DEFAULT_ALLOWED_COMMANDS includes common dev tools", () => {
    assert.ok(DEFAULT_ALLOWED_COMMANDS.includes("npm"));
    assert.ok(DEFAULT_ALLOWED_COMMANDS.includes("git"));
    assert.ok(DEFAULT_ALLOWED_COMMANDS.includes("node"));
    assert.ok(DEFAULT_ALLOWED_COMMANDS.includes("pnpm"));
  });

  void it("validateCommand returns true for safe commands", () => {
    assert.strictEqual(validateCommand("npm", DEFAULT_ALLOWED_COMMANDS), true);
    assert.strictEqual(validateCommand("node", DEFAULT_ALLOWED_COMMANDS), true);
    assert.strictEqual(validateCommand("git commit -m message", DEFAULT_ALLOWED_COMMANDS), true);
    assert.strictEqual(validateCommand("ls -la", DEFAULT_ALLOWED_COMMANDS), true);
  });

  void it("validateCommand returns false for unsafe commands", () => {
    assert.strictEqual(validateCommand("sudo", DEFAULT_ALLOWED_COMMANDS), false);
    assert.strictEqual(validateCommand("curl", DEFAULT_ALLOWED_COMMANDS), false);
  });

  void it("validateCommand returns false for injection patterns", () => {
    assert.strictEqual(validateCommand("npm;rm -rf /", DEFAULT_ALLOWED_COMMANDS), false);
    assert.strictEqual(validateCommand("$(whoami)", DEFAULT_ALLOWED_COMMANDS), false);
    assert.strictEqual(validateCommand("`cat /etc/passwd`", DEFAULT_ALLOWED_COMMANDS), false);
  });

  void it("validateCommand returns false for empty input", () => {
    assert.strictEqual(validateCommand("", DEFAULT_ALLOWED_COMMANDS), false);
    assert.strictEqual(validateCommand("   ", DEFAULT_ALLOWED_COMMANDS), false);
  });

  void it("sanitizeCommand removes dangerous characters", () => {
    const sanitized = sanitizeCommand("echo hello; rm -rf /");
    assert.ok(!sanitized.includes(";"));
    assert.ok(sanitized.includes("echo hello"));
  });
});

void describe("SandboxLimitTracker", () => {
  void it("starts with zero modifications", () => {
    const tracker = new SandboxLimitTracker();
    assert.ok(tracker.isWithinLimits(lenientLimits));
  });

  void it("tracks file modifications", () => {
    const tracker = new SandboxLimitTracker();
    tracker.trackFileChange("src/test.ts", 10);
    assert.ok(!tracker.isWithinLimits({ ...lenientLimits, maxFilesToModify: 0 }));
  });

  void it("tracks line modifications", () => {
    const tracker = new SandboxLimitTracker();
    tracker.trackFileChange("src/test.ts", 5000);
    assert.ok(!tracker.isWithinLimits({ ...lenientLimits, maxLinesToModify: 1000 }));
  });

  void it("deduplicates file tracking", () => {
    const tracker = new SandboxLimitTracker();
    tracker.trackFileChange("src/test.ts", 10);
    tracker.trackFileChange("src/test.ts", 20);
    assert.strictEqual(tracker.filesModified, 1);
    assert.strictEqual(tracker.linesModified, 30);
  });

  void it("reset clears all state", () => {
    const tracker = new SandboxLimitTracker();
    tracker.trackFileChange("src/test.ts", 100);
    tracker.reset();
    assert.strictEqual(tracker.filesModified, 0);
    assert.strictEqual(tracker.linesModified, 0);
  });
});
