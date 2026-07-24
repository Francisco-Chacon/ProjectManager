export {
  getLogger,
  createLogger,
  resetLogger,
  redactSecrets,
} from "./logger";
export type { CreateLoggerOptions } from "./logger";
export type { Logger } from "pino";

export {
  initTracer,
  getTracer,
  startSpan,
  getActiveContext,
  injectContextToHeaders,
  extractContextFromHeaders,
  otelContext,
  otelTrace,
} from "./tracer";
export type { TracerSpan } from "./tracer";

export {
  metricsRegistry,
  requestToApprovalDuration,
  requirementsTotal,
  tasksToValidPR,
  checksFirstAttempt,
  reviewCyclesPerPR,
  costPerRequirement,
  costPerPR,
  tokensPerTask,
  latencyPerProvider,
  errorsPerProvider,
  fallbackUsage,
  blockedTasks,
  permissionIncidents,
  securityIncidents,
  scaffoldingSuccess,
  ragQuality,
  ragRecall,
  memoryUsage,
  storageUsage,
  sandboxConsumption,
  activeWorktrees,
  queueDepth,
  httpRequestDuration,
  recordProviderCall,
  recordTaskOutcome,
  recordSecurityIncident,
  recordPermissionIncident,
  recordFallback,
  recordRagQuality,
  recordSandboxConsumption,
  getMetricsRegistry,
} from "./metrics";
export type { ProviderCallInput, TaskTokenInfo } from "./metrics";

export function placeholder(): string {
  return "Observability package — real implementation with Pino, OpenTelemetry, and Prometheus";
}
