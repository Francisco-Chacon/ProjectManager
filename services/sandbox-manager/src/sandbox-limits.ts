import type { SandboxLimits } from "@inverai/contracts";

export class SandboxLimitTracker {
  filesModified = 0;
  linesModified = 0;
  private readonly trackedFiles = new Set<string>();

  trackFileChange(filePath: string, linesChanged: number): void {
    if (!this.trackedFiles.has(filePath)) {
      this.trackedFiles.add(filePath);
      this.filesModified++;
    }
    this.linesModified += Math.abs(linesChanged);
  }

  isWithinLimits(limits: SandboxLimits): boolean {
    if (this.filesModified > limits.maxFilesToModify) return false;
    if (this.linesModified > limits.maxLinesToModify) return false;
    return true;
  }

  reset(): void {
    this.filesModified = 0;
    this.linesModified = 0;
    this.trackedFiles.clear();
  }
}
