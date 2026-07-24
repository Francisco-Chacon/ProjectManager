import {
  Counter,
  Histogram,
  Gauge,
  Registry,
  exponentialBuckets,
} from "prom-client";

const register = new Registry();

register.setDefaultLabels({
  app: "inverai-platform",
});

// ═══ 19 REQUIRED METRICS ═══

// 1. Tiempo de solicitud a requerimiento aprobado
export const requestToApprovalDuration = new Histogram({
  name: "inverai_request_to_approval_seconds",
  help: "Time from request creation to approval",
  labelNames: ["organization_id"],
  buckets: [60, 300, 900, 1800, 3600, 7200, 14400, 86400],
  registers: [register],
});

// 2. Requerimientos aprobados (total vs con poca edición)
export const requirementsTotal = new Counter({
  name: "inverai_requirements_total",
  help: "Total requirements created",
  labelNames: ["organization_id", "status", "edited"],
  // status: "approved" | "rejected" | "pending"
  // edited: "auto" | "heavily_edited" | "manual"
  registers: [register],
});

// 3. Tareas que producen PR válido
export const tasksToValidPR = new Counter({
  name: "inverai_tasks_to_pr_total",
  help: "Tasks that produced a valid PR",
  labelNames: ["organization_id", "outcome"],
  // outcome: "success" | "failed" | "blocked"
  registers: [register],
});

// 4. Checks aprobados en primer intento
export const checksFirstAttempt = new Counter({
  name: "inverai_checks_first_attempt_total",
  help: "Checks passed on first attempt",
  labelNames: ["organization_id", "check_type", "status"],
  // check_type: "lint" | "test" | "build" | "security" | "typecheck"
  // status: "passed" | "failed"
  registers: [register],
});

// 5. Ciclos de revisión por PR
export const reviewCyclesPerPR = new Histogram({
  name: "inverai_review_cycles",
  help: "Number of review cycles per PR",
  labelNames: ["organization_id"],
  buckets: [1, 2, 3, 5, 10],
  registers: [register],
});

// 6. Coste por requerimiento (cents)
export const costPerRequirement = new Histogram({
  name: "inverai_cost_per_requirement_cents",
  help: "Cost in USD cents per requirement",
  labelNames: ["organization_id"],
  buckets: [1, 5, 10, 25, 50, 100, 250, 500, 1000],
  registers: [register],
});

// 7. Coste por PR
export const costPerPR = new Histogram({
  name: "inverai_cost_per_pr_cents",
  help: "Cost in USD cents per PR",
  labelNames: ["organization_id"],
  buckets: [10, 50, 100, 250, 500, 1000, 2500, 5000],
  registers: [register],
});

// 8. Tokens por tarea
export const tokensPerTask = new Histogram({
  name: "inverai_tokens_per_task",
  help: "Tokens consumed per task",
  labelNames: ["organization_id", "token_type"],
  // token_type: "prompt" | "completion" | "total"
  buckets: [1000, 5000, 10000, 50000, 100000, 500000],
  registers: [register],
});

// 9. Latencia por proveedor
export const latencyPerProvider = new Histogram({
  name: "inverai_provider_latency_seconds",
  help: "API latency per provider",
  labelNames: ["organization_id", "provider", "operation"],
  // provider: "openrouter" | "openai" | "anthropic" | "local"
  // operation: "chat" | "completion" | "embedding" | "transcription"
  buckets: [0.1, 0.5, 1, 2, 5, 10, 30, 60],
  registers: [register],
});

// 10. Errores por proveedor
export const errorsPerProvider = new Counter({
  name: "inverai_provider_errors_total",
  help: "Errors per provider",
  labelNames: ["organization_id", "provider", "error_type"],
  // error_type: "timeout" | "rate_limit" | "auth" | "server_error" | "content_filter"
  registers: [register],
});

// 11. Fallbacks
export const fallbackUsage = new Counter({
  name: "inverai_fallback_total",
  help: "Fallback activations",
  labelNames: ["organization_id", "from_provider", "to_provider", "reason"],
  // reason: "timeout" | "rate_limit" | "error" | "cost" | "policy"
  registers: [register],
});

// 12. Tareas bloqueadas
export const blockedTasks = new Gauge({
  name: "inverai_blocked_tasks",
  help: "Currently blocked tasks",
  labelNames: ["organization_id", "block_reason"],
  // block_reason: "budget" | "permissions" | "ambiguity" | "tests_failed" | "secrets_detected"
  registers: [register],
});

// 13. Incidentes de permisos
export const permissionIncidents = new Counter({
  name: "inverai_permission_incidents_total",
  help: "Permission violation incidents",
  labelNames: ["organization_id", "resource_type", "action"],
  // resource_type: "organization" | "project" | "repository" | "task"
  // action: "read" | "write" | "delete" | "execute"
  registers: [register],
});

// 14. Incidentes de seguridad
export const securityIncidents = new Counter({
  name: "inverai_security_incidents_total",
  help: "Security incidents detected",
  labelNames: ["organization_id", "incident_type"],
  // incident_type: "prompt_injection" | "secret_detected" | "cross_org_access" | "sandbox_escape"
  registers: [register],
});

// 15. Proyectos base que compilan y pasan validaciones
export const scaffoldingSuccess = new Counter({
  name: "inverai_scaffolding_total",
  help: "Scaffolding results",
  labelNames: ["organization_id", "outcome"],
  // outcome: "success" | "build_failed" | "test_failed" | "validation_failed"
  registers: [register],
});

// 16. Calidad RAG (precisión, cobertura)
export const ragQuality = new Histogram({
  name: "inverai_rag_precision",
  help: "RAG retrieval precision (useful_chunks / total_retrieved)",
  labelNames: ["organization_id"],
  buckets: [0.1, 0.25, 0.5, 0.75, 0.9, 1.0],
  registers: [register],
});

export const ragRecall = new Histogram({
  name: "inverai_rag_recall",
  help: "RAG retrieval recall (retrieved_relevant / total_relevant)",
  labelNames: ["organization_id"],
  buckets: [0.1, 0.25, 0.5, 0.75, 0.9, 1.0],
  registers: [register],
});

// 17. Uso de memoria (MB)
export const memoryUsage = new Gauge({
  name: "inverai_memory_usage_mb",
  help: "Memory usage in MB",
  labelNames: ["organization_id", "memory_type"],
  // memory_type: "working" | "episodic" | "semantic" | "procedural" | "organizational"
  registers: [register],
});

// 18. Uso de almacenamiento (MB)
export const storageUsage = new Gauge({
  name: "inverai_storage_usage_mb",
  help: "Storage usage in MB",
  labelNames: ["organization_id", "storage_type"],
  // storage_type: "attachments" | "artifacts" | "vectors" | "documents"
  registers: [register],
});

// 19. Consumo de sandbox (CPU, memoria, tiempo)
export const sandboxConsumption = new Histogram({
  name: "inverai_sandbox_resource_usage",
  help: "Sandbox resource consumption",
  labelNames: ["organization_id", "resource"],
  // resource: "cpu_seconds" | "memory_mb" | "duration_seconds"
  buckets: exponentialBuckets(1, 2, 12),
  registers: [register],
});

// ─── ADDITIONAL SYSTEM METRICS ──────────────────────────────────────────────────

export const activeWorktrees = new Gauge({
  name: "inverai_active_worktrees",
  help: "Number of active worktrees",
  labelNames: ["organization_id"],
  registers: [register],
});

export const queueDepth = new Gauge({
  name: "inverai_queue_depth",
  help: "Current queue depth per job type",
  labelNames: ["organization_id", "queue_name"],
  registers: [register],
});

export const httpRequestDuration = new Histogram({
  name: "inverai_http_request_duration_seconds",
  help: "HTTP request duration in seconds",
  labelNames: ["organization_id", "method", "route", "status_code"],
  buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
  registers: [register],
});

export { register as metricsRegistry };

// ─── HELPER FUNCTIONS ───────────────────────────────────────────────────────────

export interface ProviderCallInput {
  organizationId: string;
  provider: string;
  operation: string;
  durationMs: number;
  success: boolean;
  errorType?: string;
}

export function recordProviderCall(input: ProviderCallInput): void {
  const orgLabel = { organization_id: input.organizationId };
  const labels = {
    ...orgLabel,
    provider: input.provider,
    operation: input.operation,
  };

  latencyPerProvider.observe(labels, input.durationMs / 1000);

  if (!input.success && input.errorType) {
    errorsPerProvider.inc({
      ...orgLabel,
      provider: input.provider,
      error_type: input.errorType,
    });
  }
}

export interface TaskTokenInfo {
  prompt: number;
  completion: number;
}

export function recordTaskOutcome(
  organizationId: string,
  outcome: string,
  tokens: TaskTokenInfo,
  costCents: number,
): void {
  const orgLabel = { organization_id: organizationId };

  tasksToValidPR.inc({ ...orgLabel, outcome });

  tokensPerTask.observe({ ...orgLabel, token_type: "prompt" }, tokens.prompt);
  tokensPerTask.observe(
    { ...orgLabel, token_type: "completion" },
    tokens.completion,
  );
  tokensPerTask.observe(
    { ...orgLabel, token_type: "total" },
    tokens.prompt + tokens.completion,
  );

  costPerRequirement.observe(orgLabel, costCents);
}

export function recordSecurityIncident(
  organizationId: string,
  type: string,
  _details?: Record<string, unknown>,
): void {
  securityIncidents.inc({
    organization_id: organizationId,
    incident_type: type,
  });
}

export function recordPermissionIncident(
  organizationId: string,
  resourceType: string,
  action: string,
): void {
  permissionIncidents.inc({
    organization_id: organizationId,
    resource_type: resourceType,
    action,
  });
}

export function recordFallback(
  organizationId: string,
  fromProvider: string,
  toProvider: string,
  reason: string,
): void {
  fallbackUsage.inc({
    organization_id: organizationId,
    from_provider: fromProvider,
    to_provider: toProvider,
    reason,
  });
}

export function recordRagQuality(
  organizationId: string,
  precision: number,
  recall?: number,
): void {
  ragQuality.observe({ organization_id: organizationId }, precision);
  if (recall !== undefined) {
    ragRecall.observe({ organization_id: organizationId }, recall);
  }
}

export function recordSandboxConsumption(
  organizationId: string,
  resource: string,
  value: number,
): void {
  sandboxConsumption.observe(
    { organization_id: organizationId, resource },
    value,
  );
}

export function getMetricsRegistry(): Registry {
  return register;
}
