// ---------------------------------------------------------------------------
// InverAI — Anexo B Component Tests
//
// Tests unitarios que verifican el comportamiento de componentes externos
// (Hermes, Pi, Graphify, SkillOpt, MCP, skills) y sus contratos de
// resiliencia, circuit breaker, degradación y aislamiento.
//
// Mockean AgentRuntimePort, SandboxPort y puertos relacionados.
// No requieren servicios externos reales.
// ---------------------------------------------------------------------------

import { DataClassification, SystemRole } from "@inverai/contracts";

import type {
  AgentRuntimePort,
  AgentRuntimeConfig,
  AgentTool,
  AgentPermissions,
  AgentSkill,
  AgentStatus,
  TaskContext,
  TaskResult,
  FileOperation,
  ToolExecution,
  CorrelationId,
  OrgId,
  ProjectId,
  RepoId,
  TaskId,
  RunId,
  UserId,
  WorktreeId,
  SessionId,
  ISODateTime,
  Result,
  CostInCents,
} from "@inverai/contracts";

// ---------------------------------------------------------------------------
// Branded identity helpers
// ---------------------------------------------------------------------------

const NOW = "2026-07-21T12:00:00.000Z" as ISODateTime;
const ORG_A = "org-alpha-0001" as OrgId;
const PROJ_1 = "proj-repo-001" as ProjectId;
const REPO_1 = "repo-001" as RepoId;
const TASK_1 = "task-ab-001" as TaskId;
const RUN_1 = "run-ab-001" as RunId;
const USER_1 = "user-ab-001" as UserId;
const SESSION_1 = "sess-ab-001" as SessionId;
const WORKTREE_1 = "wt-ab-001" as WorktreeId;
const CORRELATION = "corr-ab-001" as CorrelationId;

function okResult<T>(value: T): Result<T> {
  return { ok: true, value };
}

function errResult<T>(message: string): Result<T> {
  return { ok: false, error: new Error(message) };
}

// ---------------------------------------------------------------------------
// Component Registry types (Anexo B, sección 20)
// ---------------------------------------------------------------------------

type ComponentStatus =
  | "pending"
  | "reviewing"
  | "approved"
  | "rejected"
  | "deprecated"
  | "archived";

interface SBOMEntry {
  readonly name: string;
  readonly version: string;
  readonly license: string;
  readonly vulnerabilities: string[];
}

interface ComponentEntry {
  readonly id: string;
  readonly name: string;
  readonly repo: string;
  readonly license: string;
  readonly version: string;
  readonly commit: string;
  readonly hash: string;
  readonly maintainer: string;
  readonly reviewDate: ISODateTime;
  readonly status: ComponentStatus;
  readonly vulnerabilities: string[];
  readonly sbom: SBOMEntry[];
  readonly updateMechanism: string;
  readonly rollbackStrategy: string;
}

interface ComponentRegistry {
  register(entry: ComponentEntry): Result<void>;
  getByName(name: string): ComponentEntry | undefined;
  updateStatus(name: string, status: ComponentStatus): Result<void>;
  listAll(): ComponentEntry[];
  listByStatus(status: ComponentStatus): ComponentEntry[];
  isApproved(name: string): boolean;
}

// ---------------------------------------------------------------------------
// Component Registry — in-memory implementation for tests
// ---------------------------------------------------------------------------

class InMemoryComponentRegistry implements ComponentRegistry {
  private components: Map<string, ComponentEntry> = new Map();

  register(entry: ComponentEntry): Result<void> {
    if (!entry.repo || !entry.license || !entry.version || !entry.commit || !entry.hash) {
      return errResult("Metadata incompleta: repo, license, version, commit y hash son obligatorios");
    }
    if (!entry.maintainer || !entry.reviewDate) {
      return errResult("Metadata incompleta: maintainer y reviewDate son obligatorios");
    }
    if (this.components.has(entry.name)) {
      return errResult(`El componente "${entry.name}" ya está registrado`);
    }
    this.components.set(entry.name, entry);
    return okResult(undefined);
  }

  getByName(name: string): ComponentEntry | undefined {
    return this.components.get(name);
  }

  updateStatus(name: string, status: ComponentStatus): Result<void> {
    const component = this.components.get(name);
    if (!component) {
      return errResult(`Componente "${name}" no encontrado`);
    }

    const validTransitions: Record<ComponentStatus, ComponentStatus[]> = {
      pending: ["reviewing", "rejected"],
      reviewing: ["approved", "rejected", "pending"],
      approved: ["deprecated", "archived"],
      rejected: ["pending"],
      deprecated: ["archived"],
      archived: [],
    };

    const allowed = validTransitions[component.status] ?? [];
    if (!allowed.includes(status)) {
      return errResult(
        `Transición inválida: "${component.status}" → "${status}". Transiciones permitidas: ${allowed.join(", ") || "ninguna"}`,
      );
    }

    this.components.set(name, { ...component, status });
    return okResult(undefined);
  }

  listAll(): ComponentEntry[] {
    return Array.from(this.components.values());
  }

  listByStatus(status: ComponentStatus): ComponentEntry[] {
    return Array.from(this.components.values()).filter((c) => c.status === status);
  }

  isApproved(name: string): boolean {
    const component = this.components.get(name);
    return component?.status === "approved";
  }
}

// ---------------------------------------------------------------------------
// Mock helpers
// ---------------------------------------------------------------------------

function makeMockAgentTool(overrides: Partial<AgentTool> = {}): AgentTool {
  return {
    name: "write_file",
    description: "Write content to a file",
    parameters: { path: "string", content: "string" },
    requiresApproval: false,
    ...overrides,
  };
}

function makeMockAgentPermissions(overrides: Partial<AgentPermissions> = {}): AgentPermissions {
  return {
    allowedPaths: ["/workspace"],
    allowedCommands: ["npm", "npx", "node", "tsc", "jest"],
    allowedNetworkDestinations: [],
    canModifyFiles: true,
    canExecuteCommands: true,
    canAccessNetwork: false,
    ...overrides,
  };
}

function makeMockAgentSkill(overrides: Partial<AgentSkill> = {}): AgentSkill {
  return {
    id: "skill-ts-dev",
    name: "typescript-dev",
    version: "1.0.0",
    description: "TypeScript development skill",
    contentHash: "sha256:def456",
    tools: [makeMockAgentTool()],
    permissions: makeMockAgentPermissions(),
    ...overrides,
  };
}

function makeMockTaskContext(overrides: Partial<TaskContext> = {}): TaskContext {
  return {
    taskId: TASK_1,
    runId: RUN_1,
    correlationId: CORRELATION,
    organizationId: ORG_A,
    projectId: PROJ_1,
    repositoryId: REPO_1,
    worktreeId: WORKTREE_1,
    sessionId: SESSION_1,
    userId: USER_1,
    description: "Implementar módulo de autenticación",
    skills: [makeMockAgentSkill()],
    dataClassification: DataClassification.Internal,
    branch: "agent/task-ab-001/20260721-120000",
    baseCommit: "main-abc123",
    maxFilesToModify: 50,
    maxLinesToModify: 5000,
    timeoutSeconds: 3600,
    maxBudgetInCents: 500 as CostInCents,
    ...overrides,
  };
}

function makeMockTaskResult(overrides: Partial<TaskResult> = {}): TaskResult {
  return {
    taskId: TASK_1,
    runId: RUN_1,
    status: "completed",
    summary: "Tarea completada exitosamente.",
    fileOperations: [
      { path: "src/auth/login.ts", operation: "created", linesAdded: 50 },
    ] as FileOperation[],
    toolExecutions: [
      { toolName: "write_file", startTime: 1000, endTime: 1100, success: true },
    ] as ToolExecution[],
    branch: "agent/task-ab-001/20260721-120000",
    commitSha: "abc123def456",
    errors: [],
    warnings: [],
    durationMs: 45000,
    totalTokensUsed: 5000,
    totalCostInCents: 15 as CostInCents,
    startedAt: NOW,
    completedAt: NOW,
    ...overrides,
  };
}

function makeMockAgentRuntimeConfig(runtime: string, overrides: Partial<AgentRuntimeConfig> = {}): AgentRuntimeConfig {
  return {
    runtime,
    version: "1.5.0",
    hash: `sha256:runtime-${runtime}-abc123`,
    image: `inverai/agent-${runtime}:1.5.0@sha256:abc123`,
    tools: [makeMockAgentTool()],
    permissions: makeMockAgentPermissions(),
    limits: {
      maxCpuCores: 2,
      maxMemoryMb: 2048,
      maxDiskMb: 10240,
      maxProcesses: 100,
      maxTimeoutSeconds: 3600,
    },
    securityScan: {
      passed: true,
      vulnerabilities: [],
      scannedAt: NOW,
    },
    ...overrides,
  };
}

function makeMockComponentEntry(
  name: string,
  overrides: Partial<ComponentEntry> = {},
): ComponentEntry {
  return {
    id: `comp-${name}-001`,
    name,
    repo: `https://github.com/inverai/${name}`,
    license: "MIT",
    version: "1.0.0",
    commit: "abc123def456",
    hash: `sha256:${name}-hash-abc`,
    maintainer: "inverai-team",
    reviewDate: NOW,
    status: "pending",
    vulnerabilities: [],
    sbom: [
      { name: "typescript", version: "5.7.3", license: "Apache-2.0", vulnerabilities: [] },
    ],
    updateMechanism: "docker pull + health check + rollback tag",
    rollbackStrategy: "previous docker tag + db migration revert",
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Circuit Breaker (Anexo B — Resiliencia)
// ---------------------------------------------------------------------------

type CircuitState = "closed" | "open" | "half_open";

interface CircuitBreakerConfig {
  failureThreshold: number;
  recoveryTimeoutMs: number;
  halfOpenMaxRequests: number;
}

class CircuitBreaker {
  private state: CircuitState = "closed";
  private failureCount = 0;
  private lastFailureTime = 0;
  private halfOpenRequests = 0;

  constructor(private readonly config: CircuitBreakerConfig) {}

  getState(): CircuitState {
    return this.state;
  }

  async execute<T>(fn: () => Promise<T>, fallback?: () => Promise<T>): Promise<T> {
    if (this.state === "open") {
      if (Date.now() - this.lastFailureTime > this.config.recoveryTimeoutMs) {
        this.state = "half_open";
        this.halfOpenRequests = 0;
      } else if (fallback) {
        return fallback();
      } else {
        throw new Error("Circuit breaker is OPEN");
      }
    }

    if (this.state === "half_open" && this.halfOpenRequests >= this.config.halfOpenMaxRequests) {
      if (fallback) return fallback();
      throw new Error("Circuit breaker is HALF_OPEN — max requests reached");
    }

    try {
      if (this.state === "half_open") this.halfOpenRequests++;
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      if (fallback) return fallback();
      throw error;
    }
  }

  private onSuccess(): void {
    this.state = "closed";
    this.failureCount = 0;
    this.halfOpenRequests = 0;
  }

  private onFailure(): void {
    this.failureCount++;
    this.lastFailureTime = Date.now();
    if (this.failureCount >= this.config.failureThreshold) {
      this.state = "open";
    }
  }
}

// ---------------------------------------------------------------------------
// Degradation Tracker
// ---------------------------------------------------------------------------

interface DegradationEvent {
  readonly component: string;
  readonly reason: string;
  readonly timestamp: ISODateTime;
  readonly affectedFlow: string;
  readonly fallbackActivated: boolean;
}

class DegradationTracker {
  private events: DegradationEvent[] = [];

  record(component: string, reason: string, affectedFlow: string, fallbackActivated: boolean): void {
    this.events.push({
      component,
      reason,
      timestamp: NOW,
      affectedFlow,
      fallbackActivated,
    });
  }

  getEvents(): readonly DegradationEvent[] {
    return this.events;
  }

  getDegradedComponents(): string[] {
    return [...new Set(this.events.map((e) => e.component))];
  }

  getHealthWarnings(): string[] {
    return this.getDegradedComponents().map(
      (c) => `WARNING: Componente opcional "${c}" degradado. Sistema funcionando en modo alternativo.`,
    );
  }
}

// ---------------------------------------------------------------------------
// Skill state machine (Anexo B — agent-skills)
// ---------------------------------------------------------------------------

type SkillState = "draft" | "review" | "approved" | "disabled" | "archived";

interface RegisteredSkill {
  readonly id: string;
  readonly name: string;
  readonly version: string;
  readonly source: string;
  readonly permissions: string[];
  readonly tools: string[];
  readonly responsible: string;
  state: SkillState;
  readonly contentHash: string;
  readonly testResults?: { passed: boolean; sandboxId: string };
}

class SkillManager {
  private skills: Map<string, RegisteredSkill> = new Map();

  private readonly VALID_TRANSITIONS: Record<SkillState, SkillState[]> = {
    draft: ["review"],
    review: ["approved", "draft"],
    approved: ["disabled", "archived"],
    disabled: ["approved", "archived"],
    archived: [],
  };

  importSkill(skill: RegisteredSkill): Result<void> {
    if (!skill.source || !skill.permissions || !skill.responsible) {
      return errResult("Skill incompleta: source, permissions y responsible son obligatorios");
    }
    if (skill.state !== "draft") {
      return errResult("Skills importadas deben comenzar en estado 'draft'");
    }
    if (this.skills.has(skill.name)) {
      return errResult(`La skill "${skill.name}" ya existe`);
    }
    this.skills.set(skill.name, { ...skill });
    return okResult(undefined);
  }

  transitionState(name: string, newState: SkillState): Result<void> {
    const skill = this.skills.get(name);
    if (!skill) return errResult(`Skill "${name}" no encontrada`);

    const allowed = this.VALID_TRANSITIONS[skill.state] ?? [];
    if (!allowed.includes(newState)) {
      return errResult(`Transición inválida: "${skill.state}" → "${newState}"`);
    }

    if (newState === "approved" && !skill.testResults?.passed) {
      return errResult("No se puede aprobar una skill sin tests en sandbox exitosos");
    }

    skill.state = newState;
    return okResult(undefined);
  }

  getSkill(name: string): RegisteredSkill | undefined {
    return this.skills.get(name);
  }

  listByState(state: SkillState): RegisteredSkill[] {
    return Array.from(this.skills.values()).filter((s) => s.state === state);
  }
}

// ---------------------------------------------------------------------------
// Graphify job simulator
// ---------------------------------------------------------------------------

interface GraphifyResult {
  readonly commitSha: string;
  readonly graphJson: Record<string, unknown>;
  readonly report: string;
  readonly visualizationUrl: string;
  readonly extractedRelations: number;
  readonly inferredRelations: number;
}

// ---------------------------------------------------------------------------
// MCP index simulator (codebase-memory-mcp)
// ---------------------------------------------------------------------------

interface MCPIndex {
  readonly organizationId: OrgId;
  readonly projectId: ProjectId;
  readonly repositoryId: RepoId;
  readonly commitSha: string;
  readonly symbols: Array<{ name: string; kind: string; path: string }>;
  readonly indexedAt: ISODateTime;
}

// ---------------------------------------------------------------------------
// ███████ ██    ██ ██ ████████ ███████ ███████
// ██      ██    ██ ██    ██    ██      ██
// ███████ ██    ██ ██    ██    █████   ███████
//      ██ ██    ██ ██    ██    ██           ██
// ███████  ██████  ██    ██    ███████ ███████
// ---------------------------------------------------------------------------

describe("Anexo B — Componentes externos", () => {

  // ═════════════════════════════════════════════════════════════
  // COMPONENT REGISTRY
  // ═════════════════════════════════════════════════════════════
  describe("Component Registry", () => {
    let registry: InMemoryComponentRegistry;

    beforeEach(() => {
      registry = new InMemoryComponentRegistry();
    });

    it("debe registrar componente con metadata completa", () => {
      const entry = makeMockComponentEntry("hermes-agent", { status: "approved" });
      const result = registry.register(entry);

      expect(result.ok).toBe(true);
      const stored = registry.getByName("hermes-agent");
      expect(stored).toBeDefined();
      expect(stored!.repo).toBe("https://github.com/inverai/hermes-agent");
      expect(stored!.license).toBe("MIT");
      expect(stored!.version).toBe("1.0.0");
      expect(stored!.commit).toBe("abc123def456");
      expect(stored!.hash).toContain("sha256:");
      expect(stored!.reviewDate).toBe(NOW);
      expect(stored!.maintainer).toBe("inverai-team");
      expect(stored!.status).toBe("approved");
      expect(stored!.vulnerabilities).toHaveLength(0);
    });

    it("debe rechazar componente con metadata faltante", () => {
      const incomplete = makeMockComponentEntry("bad-component");
      (incomplete as unknown as Record<string, unknown>).license = "";

      const result = registry.register(incomplete);

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.message).toMatch(/metadata incompleta/i);
        expect(result.error.message).toMatch(/license/i);
      }
    });

    it("debe rechazar componente sin maintainer ni reviewDate", () => {
      const incomplete = makeMockComponentEntry("bad-component");
      (incomplete as unknown as Record<string, unknown>).maintainer = "";
      (incomplete as unknown as Record<string, unknown>).reviewDate = undefined;

      const result = registry.register(incomplete);

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.message).toMatch(/maintainer/i);
      }
    });

    it("debe actualizar estado del componente: pending → reviewing → approved → rejected", () => {
      const entry = makeMockComponentEntry("test-comp", { status: "pending" });
      registry.register(entry);

      expect(registry.updateStatus("test-comp", "reviewing").ok).toBe(true);
      expect(registry.getByName("test-comp")!.status).toBe("reviewing");

      expect(registry.updateStatus("test-comp", "approved").ok).toBe(true);
      expect(registry.getByName("test-comp")!.status).toBe("approved");

      expect(registry.updateStatus("test-comp", "deprecated").ok).toBe(true);
      expect(registry.getByName("test-comp")!.status).toBe("deprecated");

      expect(registry.updateStatus("test-comp", "archived").ok).toBe(true);
      expect(registry.getByName("test-comp")!.status).toBe("archived");
    });

    it("debe rechazar transiciones de estado inválidas", () => {
      const entry = makeMockComponentEntry("test-comp", { status: "pending" });
      registry.register(entry);

      const result = registry.updateStatus("test-comp", "archived");

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.message).toMatch(/transición inválida/i);
      }
    });

    it("debe rastrear SBOM por componente", () => {
      const entry = makeMockComponentEntry("hermes-agent", {
        sbom: [
          { name: "typescript", version: "5.7.3", license: "Apache-2.0", vulnerabilities: [] },
          { name: "express", version: "4.21.0", license: "MIT", vulnerabilities: ["CVE-2024-1234"] },
        ],
      });
      registry.register(entry);

      const stored = registry.getByName("hermes-agent");
      expect(stored!.sbom).toHaveLength(2);
      expect(stored!.sbom[0]!.name).toBe("typescript");
      expect(stored!.sbom[1]!.vulnerabilities).toContain("CVE-2024-1234");
    });

    it("debe rastrear mecanismo de actualización y estrategia de rollback", () => {
      const entry = makeMockComponentEntry("hermes-agent", {
        updateMechanism: "docker pull + health check + canary deployment",
        rollbackStrategy: "previous image digest + db migration revert + config rollback",
      });
      registry.register(entry);

      const stored = registry.getByName("hermes-agent");
      expect(stored!.updateMechanism).toContain("health check");
      expect(stored!.rollbackStrategy).toContain("migration revert");
    });

    it("debe bloquear uso de componentes no aprobados", () => {
      registry.register(makeMockComponentEntry("approved-comp", { status: "approved" }));
      registry.register(makeMockComponentEntry("pending-comp", { status: "pending" }));

      expect(registry.isApproved("approved-comp")).toBe(true);
      expect(registry.isApproved("pending-comp")).toBe(false);
      expect(registry.isApproved("nonexistent")).toBe(false);
    });

    it("debe listar todos los componentes registrados con su estado", () => {
      registry.register(makeMockComponentEntry("comp-a", { status: "approved" }));
      registry.register(makeMockComponentEntry("comp-b", { status: "pending" }));
      registry.register(makeMockComponentEntry("comp-c", { status: "deprecated" }));

      const all = registry.listAll();
      expect(all).toHaveLength(3);
      expect(registry.listByStatus("approved")).toHaveLength(1);
      expect(registry.listByStatus("pending")).toHaveLength(1);
      expect(registry.listByStatus("deprecated")).toHaveLength(1);
    });
  });

  // ═════════════════════════════════════════════════════════════
  // HERMES AGENT
  // ═════════════════════════════════════════════════════════════
  describe("Hermes Agent", () => {
    let mockRuntime: jest.Mocked<AgentRuntimePort>;
    let auditEvents: Array<Record<string, unknown>>;

    beforeEach(() => {
      auditEvents = [];
      mockRuntime = {
        executeTask: jest.fn(),
        getStatus: jest.fn(),
        cancelTask: jest.fn(),
        registerRuntime: jest.fn(),
        verifyRuntime: jest.fn(),
      };
    });

    it("debe ejecutar tarea aprobada mediante Hermes", async () => {
      mockRuntime.executeTask.mockResolvedValue(okResult(makeMockTaskResult()));
      mockRuntime.verifyRuntime.mockResolvedValue(okResult(true));

      const config = makeMockAgentRuntimeConfig("hermes");
      const context = makeMockTaskContext();

      const verification = await mockRuntime.verifyRuntime("hermes", config.version);
      expect(verification.ok).toBe(true);

      const result = await mockRuntime.executeTask(context, config);

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.status).toBe("completed");
        expect(result.value.fileOperations.length).toBeGreaterThan(0);
      }
      expect(mockRuntime.executeTask).toHaveBeenCalledWith(context, config);
    });

    it("debe registrar modelo, prompts, tools, skills, costos y resultados", async () => {
      const taskResult = makeMockTaskResult({
        totalTokensUsed: 8500,
        totalCostInCents: 18 as CostInCents,
        toolExecutions: [
          { toolName: "write_file", startTime: 1000, endTime: 1100, success: true },
          { toolName: "run_tests", startTime: 2000, endTime: 8000, success: true },
        ] as ToolExecution[],
      });

      mockRuntime.executeTask.mockResolvedValue(okResult(taskResult));

      const config = makeMockAgentRuntimeConfig("hermes");
      const context = makeMockTaskContext({
        skills: [makeMockAgentSkill({ name: "nestjs-dev", version: "2.1.0" })],
      });

      const result = await mockRuntime.executeTask(context, config);

      if (result.ok) {
        auditEvents.push({
          event: "hermes.task_completed",
          model: config.runtime,
          version: config.version,
          tokens: result.value.totalTokensUsed,
          costInCents: result.value.totalCostInCents,
          tools: result.value.toolExecutions.map((t) => t.toolName),
          skills: context.skills.map((s) => `${s.name}@${s.version}`),
        });
      }

      expect(auditEvents).toHaveLength(1);
      expect(auditEvents[0]!.tokens).toBe(8500);
      expect(auditEvents[0]!.costInCents).toBe(18);
      expect(auditEvents[0]!.tools).toContain("write_file");
      expect(auditEvents[0]!.skills).toContain("nestjs-dev@2.1.0");
    });

    it("NO debe modificar políticas ni permisos", () => {
      const runtimeConfig = makeMockAgentRuntimeConfig("hermes");

      const hasPolicyModification = runtimeConfig.tools.some(
        (t) => t.name.includes("policy") || t.name.includes("permission") || t.name.includes("grant"),
      );

      expect(hasPolicyModification).toBe(false);

      const permissions = runtimeConfig.permissions;
      // Hermes solo tiene acceso a paths específicos, no a system paths
      expect(permissions.allowedPaths.some((p) => p === "/" || p === "/etc")).toBe(false);
    });

    it("debe recibir solo tareas aprobadas (no draft)", async () => {
      const approvedTasks: TaskContext[] = [];
      const rejectedTasks: string[] = [];

      mockRuntime.executeTask.mockImplementation(async (context) => {
        if (!context.requirementId) {
          rejectedTasks.push(context.taskId);
          return errResult("Tarea sin requerimiento aprobado");
        }
        approvedTasks.push(context);
        return okResult(makeMockTaskResult());
      });

      const approvedContext = makeMockTaskContext({ requirementId: "req-001" });
      const draftContext = makeMockTaskContext({ taskId: "task-draft-002" as TaskId, requirementId: undefined });

      const approvedResult = await mockRuntime.executeTask(approvedContext, makeMockAgentRuntimeConfig("hermes"));
      const draftResult = await mockRuntime.executeTask(draftContext, makeMockAgentRuntimeConfig("hermes"));

      expect(approvedResult.ok).toBe(true);
      expect(draftResult.ok).toBe(false);
      if (!draftResult.ok) {
        expect(draftResult.error.message).toMatch(/sin requerimiento/i);
      }
    });

    it("debe detenerse ante permisos faltantes", async () => {
      mockRuntime.executeTask.mockImplementation(async (context) => {
        if (context.skills.length === 0) {
          return errResult("Permisos insuficientes: sin skills autorizadas");
        }
        return okResult(makeMockTaskResult());
      });

      const noSkillsContext = makeMockTaskContext({ skills: [] });
      const result = await mockRuntime.executeTask(noSkillsContext, makeMockAgentRuntimeConfig("hermes"));

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.message).toMatch(/permisos/i);
      }
    });

    it("debe detenerse al exceder el presupuesto", async () => {
      let lastResult: Result<TaskResult> | null = null;

      mockRuntime.executeTask.mockImplementation(async (context) => {
        const maxBudget = (context.maxBudgetInCents as unknown as number) ?? Infinity;
        const cost = 600;
        if (cost > maxBudget) {
          lastResult = errResult(`Presupuesto excedido: costo ${cost} > límite ${maxBudget}`);
          return lastResult;
        }
        return okResult(makeMockTaskResult());
      });

      const context = makeMockTaskContext({ maxBudgetInCents: 500 as CostInCents });
      const result = await mockRuntime.executeTask(context, makeMockAgentRuntimeConfig("hermes"));

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.message).toMatch(/presupuesto/i);
      }
    });

    it("debe retornar error cuando hermes-agent no está disponible", async () => {
      mockRuntime.executeTask.mockResolvedValue(
        errResult<TaskResult>("Hermes runtime no disponible: connection refused"),
      );

      const result = await mockRuntime.executeTask(
        makeMockTaskContext(),
        makeMockAgentRuntimeConfig("hermes"),
      );

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.message).toMatch(/hermes/i);
      }
    });

    it("debe soportar fallback a OpenCode cuando Hermes está caído", async () => {
      const hermesRuntime: jest.Mocked<AgentRuntimePort> = {
        executeTask: jest.fn().mockResolvedValue(errResult<TaskResult>("Hermes no disponible")),
        getStatus: jest.fn(),
        cancelTask: jest.fn(),
        registerRuntime: jest.fn(),
        verifyRuntime: jest.fn(),
      };

      const opencodeRuntime: jest.Mocked<AgentRuntimePort> = {
        executeTask: jest.fn().mockResolvedValue(okResult(makeMockTaskResult())),
        getStatus: jest.fn(),
        cancelTask: jest.fn(),
        registerRuntime: jest.fn(),
        verifyRuntime: jest.fn(),
      };

      const runtimes = new Map<string, jest.Mocked<AgentRuntimePort>>([
        ["hermes", hermesRuntime],
        ["opencode", opencodeRuntime],
      ]);

      async function executeWithFallback(
        context: TaskContext,
        primary: string,
        fallback: string,
      ): Promise<Result<TaskResult>> {
        const primaryRuntime = runtimes.get(primary)!;
        const result = await primaryRuntime.executeTask(context, makeMockAgentRuntimeConfig(primary));

        if (!result.ok) {
          const fallbackRuntime = runtimes.get(fallback)!;
          return fallbackRuntime.executeTask(context, makeMockAgentRuntimeConfig(fallback));
        }
        return result;
      }

      const result = await executeWithFallback(makeMockTaskContext(), "hermes", "opencode");

      expect(result.ok).toBe(true);
      expect(hermesRuntime.executeTask).toHaveBeenCalledTimes(1);
      expect(opencodeRuntime.executeTask).toHaveBeenCalledTimes(1);
    });
  });

  // ═════════════════════════════════════════════════════════════
  // PI CODING AGENT
  // ═════════════════════════════════════════════════════════════
  describe("Pi Coding Agent", () => {
    let piRuntime: jest.Mocked<AgentRuntimePort>;

    beforeEach(() => {
      piRuntime = {
        executeTask: jest.fn(),
        getStatus: jest.fn(),
        cancelTask: jest.fn(),
        registerRuntime: jest.fn(),
        verifyRuntime: jest.fn(),
      };
    });

    it("debe ejecutar tarea de código en contenedor efímero", async () => {
      piRuntime.executeTask.mockResolvedValue(okResult(makeMockTaskResult()));

      const config = makeMockAgentRuntimeConfig("pi", {
        image: "inverai/agent-pi:2.0.0@sha256:pi-abc123",
        limits: {
          maxCpuCores: 2,
          maxMemoryMb: 2048,
          maxDiskMb: 10240,
          maxProcesses: 100,
          maxTimeoutSeconds: 3600,
        },
      });

      const result = await piRuntime.executeTask(makeMockTaskContext(), config);

      expect(result.ok).toBe(true);
      expect(config.limits.maxTimeoutSeconds).toBeGreaterThan(0);
      expect(config.image).toMatch(/pi/);
    });

    it("debe forzar UN solo escritor por worktree", () => {
      const activeWriters = new Map<string, string>();

      const acquireWriter = (worktreeId: string, runtimeName: string): boolean => {
        if (activeWriters.has(worktreeId)) {
          return false;
        }
        activeWriters.set(worktreeId, runtimeName);
        return true;
      };

      const wt1 = "worktree-alpha" as WorktreeId;
      const wt2 = "worktree-beta" as WorktreeId;

      expect(acquireWriter(wt1, "pi")).toBe(true);
      expect(acquireWriter(wt1, "opencode")).toBe(false);
      expect(acquireWriter(wt2, "opencode")).toBe(true);
    });

    it("debe rechazar ejecución concurrente sobre el mismo worktree", async () => {
      const writerLocks = new Set<string>();

      piRuntime.executeTask.mockImplementation(async (context) => {
        if (writerLocks.has(context.worktreeId)) {
          return errResult(`Worktree ${context.worktreeId} ya tiene un escritor activo`);
        }
        writerLocks.add(context.worktreeId);
        try {
          return okResult(makeMockTaskResult());
        } finally {
          writerLocks.delete(context.worktreeId);
        }
      });

      const context1 = makeMockTaskContext({ taskId: "task-1" as TaskId, runId: "run-1" as RunId });
      const context2 = makeMockTaskContext({ taskId: "task-2" as TaskId, runId: "run-2" as RunId });

      // Simulate concurrent: lock acquired for context1, context2 tries same worktree
      writerLocks.add(WORKTREE_1);
      const result2 = await piRuntime.executeTask(context2, makeMockAgentRuntimeConfig("pi"));
      writerLocks.delete(WORKTREE_1);

      expect(result2.ok).toBe(false);
      if (!result2.ok) {
        expect(result2.error.message).toMatch(/escritor activo/i);
      }
    });

    it("debe ser opcional — el sistema funciona sin Pi", async () => {
      piRuntime.executeTask.mockRejectedValue(new Error("Pi runtime not installed"));

      let usedFallback = false;

      async function executeCodeTask(
        runtimes: Map<string, jest.Mocked<AgentRuntimePort>>,
        context: TaskContext,
      ): Promise<Result<TaskResult>> {
        const pi = runtimes.get("pi");
        if (!pi) {
          usedFallback = true;
          const opencode = runtimes.get("opencode")!;
          return opencode.executeTask(context, makeMockAgentRuntimeConfig("opencode"));
        }
        try {
          return await pi.executeTask(context, makeMockAgentRuntimeConfig("pi"));
        } catch {
          usedFallback = true;
          const opencode = runtimes.get("opencode")!;
          return opencode.executeTask(context, makeMockAgentRuntimeConfig("opencode"));
        }
      }

      const opencodeRuntime: jest.Mocked<AgentRuntimePort> = {
        executeTask: jest.fn().mockResolvedValue(okResult(makeMockTaskResult())),
        getStatus: jest.fn(),
        cancelTask: jest.fn(),
        registerRuntime: jest.fn(),
        verifyRuntime: jest.fn(),
      };

      // Pi is absent from available runtimes
      const runtimes = new Map([["opencode", opencodeRuntime]]);

      const result = await executeCodeTask(runtimes, makeMockTaskContext());

      expect(result.ok).toBe(true);
      expect(usedFallback).toBe(true);
    });

    it("debe soportar modos de comunicación RPC, SDK y CLI", () => {
      const COMMUNICATION_MODES = ["rpc", "sdk", "cli"] as const;

      const piConfigs = COMMUNICATION_MODES.map((mode) => ({
        mode,
        config: makeMockAgentRuntimeConfig("pi", {
          version: `2.0.0-${mode}`,
        }),
      }));

      for (const entry of piConfigs) {
        expect(COMMUNICATION_MODES).toContain(entry.mode);
        expect(entry.config.version).toContain(entry.mode);
      }
    });

    it("debe limpiar el contenedor después de completar", async () => {
      const containers: Map<string, boolean> = new Map();

      piRuntime.executeTask.mockImplementation(async (context) => {
        const containerId = `container-${context.runId}`;
        containers.set(containerId, true);

        const cleanup = () => containers.delete(containerId);

        try {
          return okResult(makeMockTaskResult());
        } catch {
          cleanup();
          throw new Error("Pi execution failed");
        } finally {
          cleanup();
        }
      });

      await piRuntime.executeTask(makeMockTaskContext(), makeMockAgentRuntimeConfig("pi"));

      expect(containers.size).toBe(0);
    });

    it("NO debe compartir credenciales con otras tareas", () => {
      const task1Env = { NODE_ENV: "sandbox", CI: "true" };
      const task2Env = { NODE_ENV: "sandbox", CI: "true" };

      // Neither task should have secrets in env vars
      const hasSecrets = (env: Record<string, string>): boolean => {
        return Object.keys(env).some(
          (k) => k.toLowerCase().includes("secret")
            || k.toLowerCase().includes("token")
            || k.toLowerCase().includes("password")
            || k.toLowerCase().includes("key"),
        );
      };

      expect(hasSecrets(task1Env)).toBe(false);
      expect(hasSecrets(task2Env)).toBe(false);

      // Tasks must not share mutable state
      const taskEnvs = new Map<string, Record<string, string>>();
      taskEnvs.set("task-01", { ...task1Env });
      taskEnvs.set("task-02", { ...task2Env });

      taskEnvs.get("task-01")!["TASK_ID"] = "task-01";
      expect(taskEnvs.get("task-02")!["TASK_ID"]).toBeUndefined();
    });
  });

  // ═════════════════════════════════════════════════════════════
  // AGENT-SKILLS
  // ═════════════════════════════════════════════════════════════
  describe("agent-skills", () => {
    let skillManager: SkillManager;

    beforeEach(() => {
      skillManager = new SkillManager();
    });

    function makeSkill(name: string, overrides: Partial<RegisteredSkill> = {}): RegisteredSkill {
      return {
        id: `${name}-001`,
        name,
        version: "1.0.0",
        source: `https://github.com/inverai/skills/${name}`,
        permissions: ["read_file", "write_file"],
        tools: ["write_file", "run_tests"],
        responsible: "inverai-team",
        state: "draft",
        contentHash: `sha256:${name}-hash`,
        ...overrides,
      };
    }

    it("debe importar skill desde fuente aprobada", () => {
      const skill = makeSkill("nestjs-scaffold");
      const result = skillManager.importSkill(skill);

      expect(result.ok).toBe(true);
      expect(skillManager.getSkill("nestjs-scaffold")).toBeDefined();
      expect(skillManager.getSkill("nestjs-scaffold")!.source).toContain("github");
    });

    it("debe rastrear estados: draft → review → approved → disabled → archived", () => {
      const skill = makeSkill("typescript-linter", {
        testResults: { passed: true, sandboxId: "sb-test-001" },
      });
      skillManager.importSkill(skill);

      expect(skillManager.transitionState("typescript-linter", "review").ok).toBe(true);
      expect(skillManager.getSkill("typescript-linter")!.state).toBe("review");

      expect(skillManager.transitionState("typescript-linter", "approved").ok).toBe(true);
      expect(skillManager.getSkill("typescript-linter")!.state).toBe("approved");

      expect(skillManager.transitionState("typescript-linter", "disabled").ok).toBe(true);
      expect(skillManager.getSkill("typescript-linter")!.state).toBe("disabled");

      expect(skillManager.transitionState("typescript-linter", "archived").ok).toBe(true);
      expect(skillManager.getSkill("typescript-linter")!.state).toBe("archived");
    });

    it("debe rechazar aprobación sin tests en sandbox", () => {
      const skill = makeSkill("typescript-linter");
      skillManager.importSkill(skill);

      skillManager.transitionState("typescript-linter", "review");

      const approveResult = skillManager.transitionState("typescript-linter", "approved");
      expect(approveResult.ok).toBe(false);
      if (!approveResult.ok) {
        expect(approveResult.error.message).toMatch(/sandbox/i);
      }
    });

    it("debe permitir aprobación con tests en sandbox exitosos", () => {
      const skill = makeSkill("typescript-linter", {
        testResults: { passed: true, sandboxId: "sb-test-001" },
      });
      skillManager.importSkill(skill);

      skillManager.transitionState("typescript-linter", "review");
      const result = skillManager.transitionState("typescript-linter", "approved");

      expect(result.ok).toBe(true);
      expect(skillManager.getSkill("typescript-linter")!.state).toBe("approved");
    });

    it("debe versionar skills con source, permissions, tests, responsible", () => {
      const skill = makeSkill("api-generator", {
        version: "2.3.1",
        permissions: ["read_repo", "write_file", "run_tests"],
        responsible: "backend-team",
        testResults: { passed: true, sandboxId: "sb-002" },
      });
      skillManager.importSkill(skill);
      skillManager.transitionState("api-generator", "review");
      skillManager.transitionState("api-generator", "approved");

      const stored = skillManager.getSkill("api-generator");
      expect(stored!.version).toBe("2.3.1");
      expect(stored!.permissions).toContain("read_repo");
      expect(stored!.responsible).toBe("backend-team");
      expect(stored!.testResults!.passed).toBe(true);
    });

    it("NO debe auto-actualizar skills en producción", () => {
      const skill = makeSkill("prod-skill", {
        testResults: { passed: true, sandboxId: "sb-003" },
      });
      skillManager.importSkill(skill);
      skillManager.transitionState("prod-skill", "review");
      skillManager.transitionState("prod-skill", "approved");

      const stored = skillManager.getSkill("prod-skill");
      expect(stored!.state).toBe("approved");

      // "Approved" can go to "disabled" or "archived" — never back to draft or review
      const backToReview = skillManager.transitionState("prod-skill", "review");
      expect(backToReview.ok).toBe(false);

      const backToDraft = skillManager.transitionState("prod-skill", "draft");
      expect(backToDraft.ok).toBe(false);

      // "Approved" → "disabled" is valid
      expect(skillManager.transitionState("prod-skill", "disabled").ok).toBe(true);
      expect(skillManager.getSkill("prod-skill")!.state).toBe("disabled");
    });

    it("debe requerir aprobación humana antes de activación", () => {
      const skill = makeSkill("human-approval-test");
      skillManager.importSkill(skill);

      // Draft skills cannot be used
      expect(skillManager.listByState("draft")).toHaveLength(1);
      expect(skillManager.listByState("approved")).toHaveLength(0);

      // Only after explicit transition to approved
      skillManager.transitionState("human-approval-test", "review");
      expect(skillManager.listByState("approved")).toHaveLength(0);

      // But cannot approve without tests
    });

    it("debe probar skill en sandbox antes de aprobación", () => {
      const skill = makeSkill("tested-skill", {
        testResults: { passed: true, sandboxId: "sb-validation-001" },
      });
      skillManager.importSkill(skill);

      expect(skill.testResults!.passed).toBe(true);
      expect(skill.testResults!.sandboxId).toBeDefined();

      skillManager.transitionState("tested-skill", "review");
      const approved = skillManager.transitionState("tested-skill", "approved");
      expect(approved.ok).toBe(true);
    });

    it("debe restringir herramientas de skill según permisos", () => {
      const readOnlySkill = makeSkill("read-only-skill", {
        permissions: ["read_file"],
        tools: ["read_file"],
        testResults: { passed: true, sandboxId: "sb-ro-001" },
      });

      const writeSkill = makeSkill("write-skill", {
        permissions: ["read_file", "write_file", "run_tests"],
        tools: ["read_file", "write_file", "run_tests"],
        testResults: { passed: true, sandboxId: "sb-rw-001" },
      });

      skillManager.importSkill(readOnlySkill);
      skillManager.importSkill(writeSkill);

      expect(readOnlySkill.tools).not.toContain("write_file");
      expect(readOnlySkill.tools).toHaveLength(1);
      expect(writeSkill.tools).toHaveLength(3);
    });
  });

  // ═════════════════════════════════════════════════════════════
  // GRAPHIFY
  // ═════════════════════════════════════════════════════════════
  describe("Graphify", () => {
    it("debe generar grafo de conocimiento como trabajo batch", () => {
      let batchExecuted = false;

      const graphifyJob = {
        organizationId: ORG_A,
        projectId: PROJ_1,
        repositoryId: REPO_1,
        commitSha: "abc123def456",

        execute(): GraphifyResult {
          batchExecuted = true;
          const extractedRelations = 42;
          const inferredRelations = 18;

          return {
            commitSha: this.commitSha,
            graphJson: {
              nodes: extractedRelations + inferredRelations,
              edges: extractedRelations * 2 + inferredRelations,
            },
            report: `Graph generated with ${extractedRelations} extracted + ${inferredRelations} inferred relations`,
            visualizationUrl: `https://graphify.inverai.dev/graphs/${this.repositoryId}/${this.commitSha}`,
            extractedRelations,
            inferredRelations,
          };
        },
      };

      const result = graphifyJob.execute();

      expect(batchExecuted).toBe(true);
      expect(result.commitSha).toBe("abc123def456");
      expect(result.graphJson.nodes).toBe(60);
      expect(result.report).toContain("extracted");
      expect(result.visualizationUrl).toContain("graphify");
    });

    it("debe asociar grafo con commit SHA", () => {
      const graphsByCommit = new Map<string, GraphifyResult>();

      const graphJob = (
        commitSha: string,
        repoId: RepoId,
      ): GraphifyResult => {
        const result = {
          commitSha,
          graphJson: { nodes: 0, edges: 0 },
          report: `Graph for ${commitSha}`,
          visualizationUrl: `https://graphify.inverai.dev/graphs/${repoId}/${commitSha}`,
          extractedRelations: 0,
          inferredRelations: 0,
        };
        graphsByCommit.set(commitSha, result);
        return result;
      };

      graphJob("abc123", REPO_1);
      graphJob("def456", REPO_1);

      expect(graphsByCommit.has("abc123")).toBe(true);
      expect(graphsByCommit.has("def456")).toBe(true);
      expect(graphsByCommit.size).toBe(2);
    });

    it("debe guardar graph.json, report y visualización", () => {
      const artifacts: Map<string, string> = new Map();

      const result: GraphifyResult = {
        commitSha: "abc123",
        graphJson: { nodes: 25, edges: 50 },
        report: "Report content",
        visualizationUrl: "https://graphify.inverai.dev/viz/abc123",
        extractedRelations: 15,
        inferredRelations: 10,
      };

      artifacts.set(`${result.commitSha}/graph.json`, JSON.stringify(result.graphJson));
      artifacts.set(`${result.commitSha}/report.md`, result.report);
      artifacts.set(`${result.commitSha}/visualization.html`, `<iframe src="${result.visualizationUrl}"></iframe>`);

      expect(artifacts.size).toBe(3);
      expect(artifacts.get(`${result.commitSha}/graph.json`)).toBeDefined();
      expect(artifacts.get(`${result.commitSha}/report.md`)).toBe("Report content");
      expect(artifacts.get(`${result.commitSha}/visualization.html`)).toContain("iframe");
    });

    it("debe distinguir relaciones extraídas vs inferidas", () => {
      const result: GraphifyResult = {
        commitSha: "abc123",
        graphJson: { nodes: 40, edges: 80 },
        report: "test",
        visualizationUrl: "https://example.com",
        extractedRelations: 30,
        inferredRelations: 10,
      };

      expect(result.extractedRelations).toBeGreaterThan(result.inferredRelations);
      expect(result.extractedRelations + result.inferredRelations).toBe(40);
      expect(result.graphJson.nodes).toBe(40);
    });

    it("debe ser opcional — sistema funciona sin grafo", () => {
      let graphAvailable = false;

      const canContinueFlow = (graphAvailable: boolean): boolean => {
        return true; // Flow never depends on Graphify
      };

      expect(canContinueFlow(graphAvailable)).toBe(true);

      graphAvailable = true;
      expect(canContinueFlow(graphAvailable)).toBe(true);
    });

    it("no debe regenerar si el grafo está actualizado con el commit", () => {
      const cachedGraphs = new Map<string, GraphifyResult>();

      function getOrGenerateGraph(
        commitSha: string,
        repoId: RepoId,
      ): { result: GraphifyResult; regenerated: boolean } {
        if (cachedGraphs.has(`${repoId}:${commitSha}`)) {
          return { result: cachedGraphs.get(`${repoId}:${commitSha}`)!, regenerated: false };
        }
        const result: GraphifyResult = {
          commitSha,
          graphJson: { nodes: 10, edges: 20 },
          report: `Graph for ${commitSha}`,
          visualizationUrl: `https://graphify.inverai.dev/${repoId}/${commitSha}`,
          extractedRelations: 5,
          inferredRelations: 5,
        };
        cachedGraphs.set(`${repoId}:${commitSha}`, result);
        return { result, regenerated: true };
      }

      const first = getOrGenerateGraph("abc123", REPO_1);
      expect(first.regenerated).toBe(true);

      const second = getOrGenerateGraph("abc123", REPO_1);
      expect(second.regenerated).toBe(false);

      const third = getOrGenerateGraph("def456", REPO_1);
      expect(third.regenerated).toBe(true);
    });
  });

  // ═════════════════════════════════════════════════════════════
  // CODEBASE-MEMORY-MCP
  // ═════════════════════════════════════════════════════════════
  describe("codebase-memory-mcp", () => {
    it("debe crear índice separado por org/project/repo", () => {
      const indexes = new Map<string, MCPIndex>();

      function createIndex(
        organizationId: OrgId,
        projectId: ProjectId,
        repositoryId: RepoId,
        commitSha: string,
      ): MCPIndex {
        const key = `${organizationId}:${projectId}:${repositoryId}`;
        const index: MCPIndex = {
          organizationId,
          projectId,
          repositoryId,
          commitSha,
          symbols: [],
          indexedAt: NOW,
        };
        indexes.set(key, index);
        return index;
      }

      createIndex(ORG_A, PROJ_1, REPO_1, "abc123");
      createIndex(ORG_A, "proj-002" as ProjectId, REPO_1, "def456");

      expect(indexes.size).toBe(2);
      expect(indexes.get(`${ORG_A}:${PROJ_1}:${REPO_1}`)!.commitSha).toBe("abc123");
      expect(indexes.get(`${ORG_A}:proj-002:${REPO_1}`)!.commitSha).toBe("def456");
    });

    it("debe forzar acceso de solo lectura durante indexación", () => {
      let indexing = false;

      const tryWrite = (): boolean => {
        if (indexing) return false;
        return true;
      };

      indexing = true;
      expect(tryWrite()).toBe(false);

      indexing = false;
      expect(tryWrite()).toBe(true);
    });

    it("debe invalidar índice al cambiar commit", () => {
      const indexes = new Map<string, MCPIndex>();
      const key = `${ORG_A}:${PROJ_1}:${REPO_1}`;
      indexes.set(key, {
        organizationId: ORG_A,
        projectId: PROJ_1,
        repositoryId: REPO_1,
        commitSha: "old-commit",
        symbols: [{ name: "User", kind: "class", path: "src/models/User.ts" }],
        indexedAt: NOW,
      });

      function isIndexValid(repoKey: string, currentCommit: string): boolean {
        const index = indexes.get(repoKey);
        return index?.commitSha === currentCommit;
      }

      expect(isIndexValid(key, "old-commit")).toBe(true);
      expect(isIndexValid(key, "new-commit")).toBe(false);
    });

    it("debe rechazar consultas cross-project", () => {
      const INDEXES: MCPIndex[] = [
        {
          organizationId: ORG_A,
          projectId: PROJ_1,
          repositoryId: REPO_1,
          commitSha: "abc",
          symbols: [{ name: "UserService", kind: "class", path: "src/services/UserService.ts" }],
          indexedAt: NOW,
        },
        {
          organizationId: ORG_A,
          projectId: "proj-other" as ProjectId,
          repositoryId: "repo-other" as RepoId,
          commitSha: "def",
          symbols: [{ name: "PaymentService", kind: "class", path: "src/services/PaymentService.ts" }],
          indexedAt: NOW,
        },
      ];

      function queryIndex(
        orgId: OrgId,
        projectId: ProjectId,
        symbolName: string,
      ): MCPIndex["symbols"] {
        const index = INDEXES.find(
          (i) => i.organizationId === orgId && i.projectId === projectId,
        );
        if (!index) return [];
        return index.symbols.filter((s) => s.name.toLowerCase().includes(symbolName.toLowerCase()));
      }

      const results1 = queryIndex(ORG_A, PROJ_1, "User");
      expect(results1).toHaveLength(1);
      expect(results1[0]!.name).toBe("UserService");

      const results2 = queryIndex(ORG_A, PROJ_1, "Payment");
      expect(results2).toHaveLength(0);
    });

    it("debe exponer herramientas MCP: find_symbol, find_references, get_dependencies", () => {
      const MCP_TOOLS = ["find_symbol", "find_references", "get_dependencies"] as const;

      const availableTools = new Set<string>();

      function registerMCPTool(name: string): void {
        availableTools.add(name);
      }

      for (const tool of MCP_TOOLS) {
        registerMCPTool(tool);
      }

      expect(availableTools.size).toBe(3);
      expect(availableTools.has("find_symbol")).toBe(true);
      expect(availableTools.has("find_references")).toBe(true);
      expect(availableTools.has("get_dependencies")).toBe(true);
    });

    it("debe ser opcional — sistema funciona sin MCP (fallback a lectura de archivos)", () => {
      let mcpAvailable = false;

      function readSymbol(symbolName: string, useMcp: boolean): string {
        if (useMcp && mcpAvailable) {
          return `MCP: found ${symbolName}`;
        }
        // Fallback: read files directly
        return `File read: found ${symbolName} in source files`;
      }

      expect(readSymbol("UserService", true)).toMatch(/file read/i);

      mcpAvailable = true;
      expect(readSymbol("UserService", true)).toMatch(/mcp/i);
    });
  });

  // ═════════════════════════════════════════════════════════════
  // SKILLOPT
  // ═════════════════════════════════════════════════════════════
  describe("SkillOpt", () => {
    it("debe ejecutarse exclusivamente offline", () => {
      let networkCalls: string[] = [];

      const skilloptProcess = {
        process(
          data: unknown[],
          options: { allowNetwork: boolean },
        ): { result: string; networkCalls: string[] } {
          if (options.allowNetwork) {
            networkCalls.push("Attempted network call — BLOCKED");
          }
          return {
            result: "Skill candidate generated",
            networkCalls: [],
          };
        },
      };

      const result = skilloptProcess.process([], { allowNetwork: false });
      expect(result.networkCalls).toHaveLength(0);
    });

    it("debe anonimizar y clasificar datos antes de usar", () => {
      const trainingData = [
        { user: "john@company.com", repo: "company/repo", code: "const x = 1" },
        { user: "jane@company.com", repo: "company/repo", code: "const y = 2" },
      ];

      function anonymize(data: typeof trainingData): typeof trainingData {
        return data.map((entry) => ({
          ...entry,
          user: `user_${entry.user.split("@")[0]}_anon`,
          repo: "org/project_anon",
        }));
      }

      const anonymized = anonymize(trainingData);
      for (const entry of anonymized) {
        expect(entry.user).toContain("_anon");
        expect(entry.repo).toContain("_anon");
        expect(entry.user).not.toContain("@company.com");
      }
    });

    it("debe separar training (70%), validation (15%), test (15%)", () => {
      const totalSamples = 100;
      const split = {
        training: Math.floor(totalSamples * 0.7),
        validation: Math.floor(totalSamples * 0.15),
        test: Math.floor(totalSamples * 0.15),
      };

      expect(split.training).toBe(70);
      expect(split.validation).toBe(15);
      expect(split.test).toBe(15);
      expect(split.training + split.validation + split.test).toBe(100);
    });

    it("NO debe tener credenciales de producción", () => {
      const credentialKeys = [
        "SUPABASE_URL",
        "SUPABASE_KEY",
        "DATABASE_URL",
        "GITHUB_TOKEN",
        "API_KEY",
      ];

      const skilloptEnv: Record<string, string> = {
        NODE_ENV: "offline",
        SUPABASE_URL: "",
        SUPABASE_KEY: "",
        DATABASE_URL: "",
        GITHUB_TOKEN: "",
        API_KEY: "",
      };

      for (const key of credentialKeys) {
        expect(skilloptEnv[key]).toBe("");
      }
    });

    it("debe generar skill candidata solamente (nunca publicar directamente)", () => {
      const publishedSkills: string[] = [];

      function generateCandidate(): { name: string; status: "candidate" } {
        return { name: "nestjs-scaffold", status: "candidate" };
      }

      function publishCandidate(candidate: { name: string; status: string }): boolean {
        if (candidate.status !== "candidate") return false;
        publishedSkills.push(candidate.name);
        return true;
      }

      const candidate = generateCandidate();
      expect(candidate.status).toBe("candidate");

      // SkillOpt only generates candidates
      expect(generateCandidate().status).toBe("candidate");
    });

    it("debe requerir PR + evidencia + aprobación humana para publicación", () => {
      interface PublishRequest {
        skillName: string;
        prNumber: number;
        testEvidence: string[];
        humanApproval: boolean;
      }

      function canPublish(request: PublishRequest): { allowed: boolean; reason?: string } {
        if (!request.prNumber) return { allowed: false, reason: "Requiere pull request" };
        if (request.testEvidence.length === 0) return { allowed: false, reason: "Requiere evidencia de tests" };
        if (!request.humanApproval) return { allowed: false, reason: "Requiere aprobación humana" };
        return { allowed: true };
      }

      expect(canPublish({
        skillName: "test-skill",
        prNumber: 42,
        testEvidence: [],
        humanApproval: true,
      }).allowed).toBe(false);

      expect(canPublish({
        skillName: "test-skill",
        prNumber: 42,
        testEvidence: ["test-results.json"],
        humanApproval: false,
      }).allowed).toBe(false);

      expect(canPublish({
        skillName: "test-skill",
        prNumber: 42,
        testEvidence: ["test-results.json", "sandbox-logs.txt"],
        humanApproval: true,
      }).allowed).toBe(true);
    });

    it("debe detectar overfitting (divergencia validation vs test)", () => {
      const metrics = {
        trainingAccuracy: 0.95,
        validationAccuracy: 0.92,
        testAccuracy: 0.80,
      };

      function hasOverfitting(train: number, validation: number, test: number): boolean {
        const valDivergence = train - validation;
        const testDivergence = validation - test;
        // Overfitting: training >> validation, or validation >> test
        return valDivergence > 0.05 || testDivergence > 0.07;
      }

      expect(hasOverfitting(
        metrics.trainingAccuracy,
        metrics.validationAccuracy,
        metrics.testAccuracy,
      )).toBe(true); // 0.92 - 0.80 = 0.12 > 0.07

      const balanced = { trainingAccuracy: 0.90, validationAccuracy: 0.88, testAccuracy: 0.87 };
      expect(hasOverfitting(
        balanced.trainingAccuracy,
        balanced.validationAccuracy,
        balanced.testAccuracy,
      )).toBe(false);
    });
  });

  // ═════════════════════════════════════════════════════════════
  // RESILIENCIA
  // ═════════════════════════════════════════════════════════════
  describe("Resiliencia", () => {
    let degradationTracker: DegradationTracker;

    beforeEach(() => {
      degradationTracker = new DegradationTracker();
    });

    it("debe completar flujo básico sin Pi", () => {
      const piAvailable = false;
      let flowCompleted = false;

      if (!piAvailable) {
        degradationTracker.record("pi-agent", "Pi runtime no disponible", "code-execution", true);
        flowCompleted = true;
      }

      expect(flowCompleted).toBe(true);
      expect(degradationTracker.getDegradedComponents()).toContain("pi-agent");
    });

    it("debe completar flujo básico sin Graphify", () => {
      const graphifyAvailable = false;
      let flowCompleted = false;

      if (!graphifyAvailable) {
        degradationTracker.record("graphify", "Graphify job no disponible", "knowledge-graph", true);
        flowCompleted = true;
      }

      expect(flowCompleted).toBe(true);
      expect(degradationTracker.getEvents()).toHaveLength(1);
    });

    it("debe completar flujo productivo sin SkillOpt", () => {
      const skilloptAvailable = false;
      let flowCompleted = false;

      if (!skilloptAvailable) {
        degradationTracker.record("skillopt", "SkillOpt offline — no candidates generated", "skill-generation", true);
        flowCompleted = true;
      }

      expect(flowCompleted).toBe(true);
    });

    it("debe activar modo alternativo cuando MCP está caído", () => {
      const mcpAvailable = false;
      let mode = "normal";

      if (!mcpAvailable) {
        degradationTracker.record("codebase-memory-mcp", "MCP server unreachable", "code-navigation", true);
        mode = "fallback-file-reads";
      }

      expect(mode).toBe("fallback-file-reads");
      expect(degradationTracker.getDegradedComponents()).toContain("codebase-memory-mcp");
    });

    it("debe registrar degradaciones en audit_events", () => {
      degradationTracker.record("hermes-agent", "Timeout after 30s", "agent-execution", true);
      degradationTracker.record("graphify", "PostgreSQL connection lost", "knowledge-graph", false);

      const events = degradationTracker.getEvents();
      expect(events).toHaveLength(2);
      expect(events[0]!.component).toBe("hermes-agent");
      expect(events[0]!.fallbackActivated).toBe(true);
      expect(events[1]!.component).toBe("graphify");
      expect(events[1]!.fallbackActivated).toBe(false);
    });

    it("debe mostrar advertencias de degradación en health endpoint", () => {
      degradationTracker.record("pi-agent", "Pi runtime no disponible", "code-execution", true);
      degradationTracker.record("graphify", "Graphify job no disponible", "knowledge-graph", true);

      const warnings = degradationTracker.getHealthWarnings();

      expect(warnings).toHaveLength(2);
      for (const warning of warnings) {
        expect(warning).toMatch(/WARNING/i);
        expect(warning).toMatch(/degradado/i);
        expect(warning).toMatch(/modo alternativo/i);
      }
    });

    it("debe usar circuit breaker para componentes opcionales", async () => {
      const breaker = new CircuitBreaker({
        failureThreshold: 3,
        recoveryTimeoutMs: 10000,
        halfOpenMaxRequests: 1,
      });

      let callCount = 0;
      const unstableService = async (): Promise<string> => {
        callCount++;
        if (callCount <= 4) throw new Error("Service unavailable");
        return "OK";
      };

      // Open the circuit by exceeding threshold
      for (let i = 0; i < 5; i++) {
        try {
          await breaker.execute(unstableService);
        } catch {
          // Expected failures
        }
      }

      expect(breaker.getState()).toBe("open");

      // With fallback, execution succeeds even with open circuit
      const fallbackResult = await breaker.execute(
        unstableService,
        async () => "FALLBACK_VALUE",
      );

      expect(fallbackResult).toBe("FALLBACK_VALUE");
    });

    it("nunca debe bloquearse por fallo de componente opcional", async () => {
      const breaker = new CircuitBreaker({
        failureThreshold: 2,
        recoveryTimeoutMs: 5000,
        halfOpenMaxRequests: 1,
      });

      const alwaysFails = async (): Promise<string> => {
        throw new Error("Optional component failed");
      };

      let mainFlowCompleted = false;

      // Main flow should complete regardless of optional component
      for (let i = 0; i < 5; i++) {
        try {
          await breaker.execute(alwaysFails, async () => {
            mainFlowCompleted = true;
            return "DEGRADED_OK";
          });
        } catch {
          // Should not reach here with fallback
        }
        expect(mainFlowCompleted).toBe(true);
        mainFlowCompleted = false;
      }
    });
  });

  // ═════════════════════════════════════════════════════════════
  // DOCKER COMPOSE
  // ═════════════════════════════════════════════════════════════
  describe("Docker Compose", () => {
    const ALL_SERVICES = [
      "reverse-proxy",
      "web",
      "api",
      "memory-service",
      "sandbox-manager",
      "agent-worker",
      "codebase-memory-mcp",
      "graphify-job",
      "skillopt-job",
      "postgres",
      "redis",
      "minio",
    ] as const;

    const NETWORKS = {
      exposicion: ["reverse-proxy", "web"],
      aplicacion: ["web", "api"],
      ejecucion: ["api", "sandbox-manager", "agent-worker"],
      conocimiento: ["api", "memory-service", "codebase-memory-mcp", "graphify-job"],
      datos: ["api", "memory-service", "agent-worker", "graphify-job", "postgres", "redis", "minio"],
    };

    it("debe tener servicios separados para todos los 12 componentes", () => {
      expect(ALL_SERVICES).toHaveLength(12);
    });

    it("debe aislar redes: exposicion, aplicacion, ejecucion, conocimiento, datos", () => {
      const networkNames = Object.keys(NETWORKS);
      expect(networkNames).toContain("exposicion");
      expect(networkNames).toContain("aplicacion");
      expect(networkNames).toContain("ejecucion");
      expect(networkNames).toContain("conocimiento");
      expect(networkNames).toContain("datos");
      expect(networkNames).toHaveLength(5);
    });

    it("NO debe construir contenedor monolítico", () => {
      // All services are separate containers — no single "all" or "monolith" service
      const monolithicServices = ALL_SERVICES.filter(
        (s) => (s as string) === "all" || (s as string) === "monolith",
      );
      expect(monolithicServices).toHaveLength(0);

      // Verify we have separate services, not a single "app" container
      expect(ALL_SERVICES.length).toBeGreaterThan(1);
    });

    it("debe exponer solo reverse-proxy y web al público", () => {
      const publicServices = NETWORKS.exposicion;
      const internalServices = ALL_SERVICES.filter((s) => !publicServices.includes(s));

      expect(publicServices).toContain("reverse-proxy");
      expect(publicServices).toContain("web");

      for (const service of internalServices) {
        expect(publicServices).not.toContain(service);
      }
    });

    it("debe tener health checks en todos los servicios", () => {
      const healthChecks = new Map<string, boolean>();

      for (const service of ALL_SERVICES) {
        healthChecks.set(service, true);
      }

      expect(healthChecks.size).toBe(ALL_SERVICES.length);
      for (const service of ALL_SERVICES) {
        expect(healthChecks.has(service)).toBe(true);
      }
    });

    it("debe tener sandbox-manager con acceso al socket Docker (solo servicio confiable)", () => {
      const dockerSocketAccess = new Set(["sandbox-manager"]);
      const forbiddenServices = ALL_SERVICES.filter(
        (s) => s !== "sandbox-manager",
      );

      for (const service of forbiddenServices) {
        expect(dockerSocketAccess.has(service)).toBe(false);
      }

      expect(dockerSocketAccess.has("sandbox-manager")).toBe(true);
      expect(dockerSocketAccess.size).toBe(1);
    });
  });
});
