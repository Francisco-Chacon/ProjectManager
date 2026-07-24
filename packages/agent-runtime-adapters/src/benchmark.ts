// ---------------------------------------------------------------------------
// InverAI — Runtime Benchmark Framework
// Framework for comparing runtime performance across task types.
// Works with mocks for now; real runtimes can be plugged in later.
// ---------------------------------------------------------------------------

import type {
  AgentRuntimePort,
  AgentRuntimeConfig,
  TaskContext,
  TaskResult,
  Result,
} from "@inverai/contracts";
import { AppError } from "@inverai/contracts";

export interface RuntimeBenchmark {
  /** Name of the runtime being benchmarked */
  runtimeName: string;
  /** Category of the task executed */
  taskType: string;
  /** Percentage of tasks completed successfully */
  successRate: number;
  /** Average execution duration in milliseconds */
  avgDurationMs: number;
  /** Average tokens consumed per task */
  avgTokensUsed: number;
  /** Average cost in cents (USD) */
  avgCostCents: number;
  /** Number of tests that passed */
  testsPassed: number;
  /** Number of lint errors found */
  lintErrors: number;
  /** Human reviewer quality score (0-10) */
  humanReviewScore: number;
  /** Number of times a retry was needed */
  retriesNeeded: number;
  /** Whether a fallback runtime was used */
  fallbackUsed: boolean;
  /** Timestamp of the benchmark run */
  executedAt: string;
}

function calculateSuccessRate(results: Result<TaskResult>[]): number {
  if (results.length === 0) return 0;
  const succeeded = results.filter((r) => r.ok).length;
  return Math.round((succeeded / results.length) * 10000) / 100;
}

function calculateAvgDuration(results: Result<TaskResult>[]): number {
  const successful = results.filter(
    (r): r is Extract<typeof r, { ok: true }> => r.ok,
  );
  if (successful.length === 0) return 0;
  const total = successful.reduce((sum, r) => sum + r.value.durationMs, 0);
  return Math.round(total / successful.length);
}

function calculateAvgTokens(results: Result<TaskResult>[]): number {
  const successful = results.filter(
    (r): r is Extract<typeof r, { ok: true }> => r.ok,
  );
  if (successful.length === 0) return 0;
  const total = successful.reduce((sum, r) => sum + r.value.totalTokensUsed, 0);
  return Math.round(total / successful.length);
}

function calculateAvgCost(results: Result<TaskResult>[]): number {
  const successful = results.filter(
    (r): r is Extract<typeof r, { ok: true }> => r.ok,
  );
  if (successful.length === 0) return 0;
  const total = successful.reduce((sum, r) => sum + r.value.totalCostInCents, 0);
  return Math.round(total / successful.length);
}

function countRetries(attemptsPerTask: number): number {
  return Math.max(0, attemptsPerTask - 1);
}

/**
 * Executes the SAME task on multiple runtimes and collects
 * comparable metrics. Useful for A/B testing runtimes.
 *
 * @param task - The task context to benchmark.
 * @param config - The runtime config (same for all runtimes).
 * @param runtimes - Array of runtime adapters to compare.
 * @param retries - Maximum retries per runtime (default 1, no retry).
 * @returns Array of benchmark results, one per runtime.
 */
export async function compareRuntimes(
  task: TaskContext,
  config: AgentRuntimeConfig,
  runtimes: AgentRuntimePort[],
  retries = 1,
): Promise<RuntimeBenchmark[]> {
  const benchmarks: RuntimeBenchmark[] = [];

  for (const runtime of runtimes) {
    let attempts = 0;
    const fallbackUsed = false;

    let lastResult: Result<TaskResult> = {
      ok: false,
      error: new AppError("NO_EXECUTION", "No execution attempted"),
    };

    for (let attempt = 1; attempt <= retries; attempt++) {
      attempts = attempt;
      const result = await runtime.executeTask(task, config);
      lastResult = result;

      if (result.ok) break;

      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
      }
    }

    const results: Result<TaskResult>[] = [lastResult];

    benchmarks.push({
      runtimeName: (runtime as unknown as { runtimeName?: string }).runtimeName ?? "unknown",
      taskType: "code_modification",
      successRate: calculateSuccessRate(results),
      avgDurationMs: calculateAvgDuration(results),
      avgTokensUsed: calculateAvgTokens(results),
      avgCostCents: calculateAvgCost(results),
      testsPassed: lastResult.ok ? lastResult.value.errors.length === 0 ? 1 : 0 : 0,
      lintErrors: 0,
      humanReviewScore: 0,
      retriesNeeded: countRetries(attempts),
      fallbackUsed,
      executedAt: new Date().toISOString(),
    });
  }

  return benchmarks.sort((a, b) => b.successRate - a.successRate || a.avgCostCents - b.avgCostCents);
}

/**
 * Recommends the best runtime based on benchmark results.
 * Criteria (in priority order):
 * 1. Highest success rate
 * 2. Lowest average cost
 * 3. Fewest retries
 * 4. Highest human review score
 *
 * @param benchmarks - Results from compareRuntimes.
 * @returns Name of the recommended runtime.
 */
export function recommendRuntime(benchmarks: RuntimeBenchmark[]): string {
  if (benchmarks.length === 0) {
    return "opencode";
  }

  const sorted = [...benchmarks].sort((a, b) => {
    const successDiff = b.successRate - a.successRate;
    if (successDiff !== 0) return successDiff;

    const costDiff = a.avgCostCents - b.avgCostCents;
    if (costDiff !== 0) return costDiff;

    const retryDiff = a.retriesNeeded - b.retriesNeeded;
    if (retryDiff !== 0) return retryDiff;

    return b.humanReviewScore - a.humanReviewScore;
  });

  return sorted[0]!.runtimeName;
}

/**
 * Creates a mock benchmark result for testing.
 * Useful before real runtimes are integrated.
 */
export function createMockBenchmark(
  runtimeName: string,
  overrides: Partial<RuntimeBenchmark> = {},
): RuntimeBenchmark {
  return {
    runtimeName,
    taskType: "code_modification",
    successRate: 95,
    avgDurationMs: 45_000,
    avgTokensUsed: 12_000,
    avgCostCents: 50,
    testsPassed: 1,
    lintErrors: 0,
    humanReviewScore: 8,
    retriesNeeded: 0,
    fallbackUsed: false,
    executedAt: new Date().toISOString(),
    ...overrides,
  };
}
