import { Injectable, Inject, Optional, Logger } from "@nestjs/common";
import { InjectQueue } from "@nestjs/bullmq";
import { Queue } from "bullmq";
import { PrismaService } from "../../common/database/prisma.service";
import { EventService } from "./event.service";
import { RedisLockService } from "./redis-lock.service";
import { BudgetService } from "../budgets/budget.service";
import { CheckpointService } from "../checkpoint/checkpoint.service";
import { NotificationService } from "../notifications/notification.service";
import { createRuntimeAdapter, getRuntimeEntry } from "./runtime-factory";
import {
  GitHubAdapter,
  GitHubAdapterConfig,
  GitHubTokenResolver,
  buildPRBody,
} from "@inverai/github-adapter";
import { ForgejoAdapter, ForgejoAdapterConfig } from "@inverai/forgejo-adapter";
import { GitHubUserTokenSource } from "../user-provider-keys/github-token-source";
import { SettingsService } from "../settings/settings.service";
import { AI_DEFAULTS } from "../../common/ai-config";
import type {
  AgentRuntimePort,
  GitHostingPort,
  SandboxPort,
  TaskContext,
  AgentRuntimeConfig,
  AgentPermissions,
  AgentSkill,
  AgentTool,
  FileOperation,
  GitHostingProvider,
  TaskId,
  RunId,
  CorrelationId,
} from "@inverai/contracts";
import { DataClassification } from "@inverai/contracts";
import type { Prisma } from "@prisma/client";
import type { FileChange, TestResult } from "@inverai/github-adapter";
import { checkBudget } from "./stop-conditions";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const GIT_HOSTING_PORT_TOKEN = "GitHostingPort";
/** @deprecated Use GIT_HOSTING_PORT_TOKEN */
export const GITHUB_PORT_TOKEN = GIT_HOSTING_PORT_TOKEN;
export const RUNTIME_PORT_TOKEN = "RuntimePort";
export const SANDBOX_PORT_TOKEN = "SandboxPort";

const DEFAULT_ESTIMATED_COST_CENTS = 500;

@Injectable()
export class TaskOrchestratorService {
  private readonly logger = new Logger(TaskOrchestratorService.name);
  private gitHostingAdapter: GitHostingPort | null = null;
  private forgejoAdapter: ForgejoAdapter | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly eventService: EventService,
    private readonly lockService: RedisLockService,
    private readonly budgetService: BudgetService,
    private readonly checkpointService: CheckpointService,
    private readonly notificationService: NotificationService,
    private readonly githubUserTokenSource: GitHubUserTokenSource,
    private readonly settingsService: SettingsService,
    @Optional() @Inject(GIT_HOSTING_PORT_TOKEN) injectedGitHosting?: GitHostingPort,
    @Optional() @Inject(RUNTIME_PORT_TOKEN) private readonly injectedRuntime?: AgentRuntimePort,
    @Optional() @Inject(SANDBOX_PORT_TOKEN) private readonly sandbox?: SandboxPort,
    @Optional() @InjectQueue("graphify-analysis") private readonly graphifyQueue?: Queue,
    @Optional() @InjectQueue("task-execution") private readonly taskQueue?: Queue,
  ) {
    if (injectedGitHosting) {
      this.gitHostingAdapter = injectedGitHosting;
    }
  }

  private async getGitHosting(
    repository?: { platform?: string; fullName?: string; organizationId?: string },
    userId?: string,
  ): Promise<GitHostingPort> {
    const platform: GitHostingProvider = (repository?.platform || "github") as GitHostingProvider;

    if (platform === "forgejo") {
      if (!this.forgejoAdapter) {
        const orgId = repository?.organizationId;
        let forgejoUrl = process.env["FORGEJO_URL"] ?? "";
        let forgejoToken = process.env["FORGEJO_TOKEN"] ?? "";

        if (orgId) {
          const dbUrl = (await this.settingsService.getRawValue(orgId, "git_hosting", "forgejo_url"))?.trim();
          const dbToken = (await this.settingsService.getRawValue(orgId, "git_hosting", "forgejo_token"))?.trim();
          if (dbUrl) forgejoUrl = dbUrl;
          if (dbToken) forgejoToken = dbToken;
        }

        if (!forgejoUrl || !forgejoToken) {
          throw new Error(
            "Repository configured with platform=forgejo but Forgejo URL and token are not set. " +
            "Configure them in Admin > Settings > Forgejo or via FORGEJO_URL/FORGEJO_TOKEN env vars.",
          );
        }
        this.forgejoAdapter = new ForgejoAdapter({
          baseUrl: forgejoUrl,
          token: forgejoToken,
        });
      }
      return this.forgejoAdapter;
    }

    // GitHub (default)
    if (!this.gitHostingAdapter) {
      const orgId = repository?.organizationId;

      let appId = process.env["GITHUB_APP_ID"] ?? "";
      let privateKey = (process.env["GITHUB_APP_PRIVATE_KEY"] ?? "").replace(/\\n/g, "\n");
      let clientId = process.env["GITHUB_APP_CLIENT_ID"] ?? undefined;
      let clientSecret = process.env["GITHUB_APP_CLIENT_SECRET"] ?? undefined;
      let orgPat = process.env["GITHUB_ORG_PAT"] ?? null;

      if (orgId) {
        const dbAppId = await this.settingsService.getRawValue(orgId, "api_keys", "github_app_id");
        const dbPrivateKey = await this.settingsService.getRawValue(orgId, "api_keys", "github_private_key");
        const dbClientId = await this.settingsService.getRawValue(orgId, "api_keys", "github_app_client_id");
        const dbClientSecret = await this.settingsService.getRawValue(orgId, "api_keys", "github_app_client_secret");
        const dbOrgPat = await this.settingsService.getRawValue(orgId, "git_hosting", "github_org_pat");
        if (dbAppId) appId = dbAppId;
        if (dbPrivateKey) privateKey = dbPrivateKey.replace(/\\n/g, "\n");
        if (dbClientId) clientId = dbClientId;
        if (dbClientSecret) clientSecret = dbClientSecret;
        if (dbOrgPat) orgPat = dbOrgPat;
      }

      const config: GitHubAdapterConfig = {
        appId,
        privateKey,
        clientId,
        clientSecret,
      };
      const adapter = new GitHubAdapter(config);
      const resolver = new GitHubTokenResolver(orgPat, this.githubUserTokenSource);
      adapter.setTokenResolver(resolver);
      this.gitHostingAdapter = adapter;
    }

    const adapter = this.gitHostingAdapter!;
    if (typeof (adapter as any).setCurrentUser === "function") {
      (adapter as GitHubAdapter).setCurrentUser(userId);
    }
    return adapter;
  }

  /** @deprecated Use getGitHosting() */
  private async getGitHub(userId?: string): Promise<GitHostingPort> {
    return this.getGitHosting(undefined, userId);
  }

  private async loadTaskSkills(
    orgId: string,
    selectedSkillIds: string[] | undefined,
    isAuditTask?: boolean,
  ): Promise<AgentSkill[]> {
    // Si no hay skills seleccionadas pero es una tarea de auditoría, cargar las
    // skills de QA integradas por defecto.
    const ids =
      selectedSkillIds && selectedSkillIds.length > 0
        ? selectedSkillIds
        : isAuditTask
          ? ["seed-qa-security", "seed-qa-accessibility", "seed-qa-performance", "seed-qa-form-testing", "seed-qa-e2e", "seed-report-generator"]
          : [];

    if (ids.length === 0) return [];

    const skills = await this.prisma.skill.findMany({
      where: {
        organizationId: orgId,
        id: { in: ids },
        status: "approved",
      },
    });

    return skills.map((s) => ({
      id: s.id,
      name: s.name,
      version: String(s.version),
      description: s.description,
      contentHash: "",
      tools: ((s.tools ?? []) as unknown[]).map((t) => t as AgentTool),
      permissions: {
        actions: [],
        allowedCommands: [],
        allowedPaths: [],
        allowedNetworkDestinations: [],
        canModifyFiles: false,
        canExecuteCommands: false,
        canAccessNetwork: false,
        readResources: [],
        writeResources: [],
      },
    }));
  }

  private buildRequirementPrompt(task: {
    requirement?: { title?: string; description?: string; scope?: string | null; acceptanceCriteria?: unknown; priority?: string | null; impact?: string | null } | null;
  }): string {
    const req = task.requirement;
    if (!req) return "";

    const parts: string[] = [];
    if (req.title) parts.push(`## Título\n${req.title}`);
    if (req.description) parts.push(`## Descripción\n${req.description}`);
    if (req.scope) parts.push(`## Alcance\n${req.scope}`);
    if (req.priority) parts.push(`## Prioridad\n${req.priority}`);
    if (req.impact) parts.push(`## Impacto\n${req.impact}`);

    const criteria = req.acceptanceCriteria;
    if (criteria) {
      const arr = Array.isArray(criteria) ? criteria : [];
      if (arr.length > 0) {
        parts.push(`## Criterios de aceptación\n${arr.map((c, i) => `${i + 1}. ${String(c)}`).join("\n")}`);
      }
    }

    return parts.join("\n\n");
  }

  private buildDescription(task: {
    config?: unknown;
    requirement?: { title?: string; description?: string; scope?: string | null; acceptanceCriteria?: unknown; priority?: string | null; impact?: string | null } | null;
  }): string {
    const configDesc = (task.config as Record<string, unknown> | null | undefined)?.["description"];
    if (typeof configDesc === "string" && configDesc.trim()) {
      return configDesc;
    }
    return this.buildRequirementPrompt(task);
  }

  private buildTaskTitle(
    task: { requirement?: { title?: string | null } | null },
    fallback: string,
  ): string {
    const reqTitle = task.requirement?.title?.trim();
    if (reqTitle) {
      // Quita prefijos tipo "feat:", "## Título" y el markdown sobrante.
      return reqTitle
        .replace(/^feat:\s*/i, "")
        .replace(/^##?\s*Título\s*:?\s*/i, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 72);
    }
    return fallback
      .replace(/^feat:\s*/i, "")
      .replace(/^##?\s*Título\s*:?\s*/i, "")
      .replace(/[#*_`]+/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 72) || "Task";
  }

  private async loadSandboxLimits(orgId: string) {
    const raw = {
      cpu: await this.settingsService.getRawValue(orgId, "sandbox", "cpu_limit"),
      memory: await this.settingsService.getRawValue(orgId, "sandbox", "memory_limit_mb"),
      disk: await this.settingsService.getRawValue(orgId, "sandbox", "disk_limit_mb"),
      processes: await this.settingsService.getRawValue(orgId, "sandbox", "process_limit"),
      timeout: await this.settingsService.getRawValue(orgId, "sandbox", "timeout_seconds"),
      allowlist: await this.settingsService.getRawValue(orgId, "sandbox", "network_allowlist"),
    };

    const networkAllowlist = raw.allowlist
      ? raw.allowlist.split(",").map((d) => d.trim()).filter(Boolean)
      : ["github.com", "api.github.com", "npmjs.org", "registry.npmjs.org", "ollama.com"];

    return {
      maxCpuCores: Number(raw.cpu ?? "4"),
      maxMemoryMb: Number(raw.memory ?? "8192"),
      maxDiskMb: Number(raw.disk ?? "8192"),
      maxProcesses: Number(raw.processes ?? "100"),
      maxTimeoutSeconds: Number(raw.timeout ?? "1800"),
      networkAllowlist,
    };
  }

  private async loadProviderEnv(orgId: string): Promise<Record<string, string>> {
    const providerKeys = [
      "openrouter_key",
      "openai_key",
      "anthropic_key",
      "google_key",
      "mistral_key",
      "groq_key",
      "deepseek_key",
      "Ollama_key",
    ];

    const providerEnvVar: Record<string, string> = {
      openrouter_key: "OPENROUTER_API_KEY",
      openai_key: "OPENAI_API_KEY",
      anthropic_key: "ANTHROPIC_API_KEY",
      google_key: "GOOGLE_GENERATIVE_AI_API_KEY",
      mistral_key: "MISTRAL_API_KEY",
      groq_key: "GROQ_API_KEY",
      deepseek_key: "DEEPSEEK_API_KEY",
      Ollama_key: "OLLAMA_API_KEY",
    };

    const env: Record<string, string> = {};
    for (const key of providerKeys) {
      const raw = await this.settingsService.getRawValue(orgId, "api_keys", key);
      if (!raw) continue;
      const envVar = providerEnvVar[key];
      if (envVar) env[envVar] = raw;
    }

    const openRouterGlobal = process.env["OPENROUTER_API_KEY"];
    if (openRouterGlobal && !env["OPENROUTER_API_KEY"]) {
      env["OPENROUTER_API_KEY"] = openRouterGlobal;
    }

    return env;
  }

  async executeTask(taskId: string, runId: string): Promise<void> {
    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
      include: {
        repository: true,
        requirement: true,
        project: true,
      },
    });

    if (!task) {
      this.eventService.emit({
        taskId,
        runId,
        status: "failed",
        error: "Task not found",
      });
      return;
    }

    if (task.status !== "queued") {
      this.eventService.emit({
        taskId,
        runId,
        status: task.status,
        error: `Task is not queued (current: ${task.status})`,
      });
      return;
    }

    const budgetCheck = await this.budgetService.checkBudget(
      task.organizationId,
      DEFAULT_ESTIMATED_COST_CENTS,
    );

    if (!budgetCheck.fits) {
      await this.failTask(
        task.id,
        task.organizationId,
        `Budget exceeded: remaining ${budgetCheck.remaining}c is less than estimated ${DEFAULT_ESTIMATED_COST_CENTS}c`,
      );
      this.eventService.emit({
        taskId,
        runId,
        status: "failed",
        error: "Organization budget exceeded",
      });
      return;
    }

    const fullName = task.repository?.fullName ?? "";
    const owner = fullName.split("/")[0] ?? "";
    const repoName = fullName.split("/")[1] ?? "";
    const branch = `agent/${taskId}-${Date.now()}`;
    const worktreeId = `${task.repositoryId}:${branch}`;
    const correlationId = task.correlationId;

    const taskConfig = task.config as Record<string, unknown> | undefined;
    const modelOverride = taskConfig?.["model"] as string | undefined;
    // Deriva el provider del modelo (formato proveedor/modelo) si no viene en config.
    const configProvider = taskConfig?.["provider"] as string | undefined;
    const modelPrefix = modelOverride?.split("/")[0]?.toLowerCase();
    const hasModelPrefix = modelOverride?.includes("/") && modelPrefix !== "openai" && modelPrefix !== "ollama";
    const taskProvider = configProvider
      ?? (modelPrefix === "ollama" ? "ollama"
        : hasModelPrefix ? modelPrefix
        : "openrouter");
    const taskSkillIds = (taskConfig?.["skillIds"] as string[] | undefined) ?? [];

    const agentRun = await this.prisma.agentRun.create({
      data: {
        taskId,
        runId,
        agentType: "opencode",
        model: modelOverride || AI_DEFAULTS.chat,
        provider: taskProvider,
        skills: [] as unknown as Prisma.InputJsonValue,
        tools: [] as unknown as Prisma.InputJsonValue,
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0,
        cost: 0,
        status: "running",
        startedAt: new Date(),
      },
    });

    await this.transition(task.id, task.organizationId, "preparing");

    const createdBy = (task as any).createdBy as string | undefined;

    const repoLockInfo = await this.lockService.getLockInfo(worktreeId, correlationId as any);
    if (repoLockInfo.ok && repoLockInfo.value) {
      const lockedByUser = repoLockInfo.value.metadata?.userId;
      if (lockedByUser && lockedByUser !== createdBy) {
        throw new Error(
          `Este repositorio ya está siendo trabajado por otro usuario. Liberá el lock e intentá de nuevo.`,
        );
      }
    }

    let commitSha: string | undefined;

    try {
      const lockResult = await this.lockService.acquire(
        worktreeId,
        taskId,
        {
          ttlMs: 30 * 60 * 1000,
          metadata: {
            taskId: taskId as any,
            runId: runId as any,
            userId: createdBy ?? "unknown",
            repositoryId: task.repositoryId as any,
            branch,
            worktreeId: worktreeId as any,
          },
        },
        correlationId as any,
      );

      if (!lockResult.ok) {
        throw new Error(
          `Could not acquire lock on ${worktreeId}: ${lockResult.error.message}`,
        );
      }

      const gh = await this.getGitHosting(
        { ...task.repository, organizationId: task.organizationId },
        createdBy,
      );

      const defaultBranch = task.repository?.defaultBranch ?? "main";
      const baseBranch = task.sourceBranch ?? defaultBranch;

      const shaResult = await gh.getBranchSha(
        owner,
        repoName,
        baseBranch,
        correlationId as any,
      );

      if (!shaResult.ok) {
        throw new Error(
          `Could not get base branch SHA: ${shaResult.error.message}`,
        );
      }

      const baseSha = shaResult.value;

      const branchResult = await gh.createBranch(
        owner,
        repoName,
        branch,
        baseSha,
        correlationId as any,
      );

      if (!branchResult.ok) {
        throw new Error(
          `Could not create branch ${branch}: ${branchResult.error.message}`,
        );
      }

      await this.transition(task.id, task.organizationId, "running");
      const cfg = task.config as Record<string, unknown> | undefined;
      await this.checkpointService.save(agentRun.id, "pipeline.setup", {
        branch, baseSha, worktreeId, runtimeName: cfg?.["agentRuntime"] ?? "opencode",
      });

      const taskConfig = task.config as Record<string, unknown> | undefined;
      const runtimeName = (taskConfig?.["agentRuntime"] as string | undefined) ?? "opencode";
      const maxBudgetInCents = (taskConfig?.["maxBudgetInCents"] as number | undefined) ?? budgetCheck.remaining;

      const runtime = this.injectedRuntime ?? createRuntimeAdapter(runtimeName);
      if (!runtime) {
        throw new Error(`Runtime ${runtimeName} not available or no adapter found`);
      }

      const registryEntry = this.injectedRuntime
        ? { version: "injected", hash: "injected" }
        : getRuntimeEntry(runtimeName);
      if (!registryEntry) {
        throw new Error(`Runtime ${runtimeName} not registered`);
      }

      const description = this.buildDescription(task);

      const cloneResult = await gh.cloneRepository(
        owner,
        repoName,
        { ref: baseBranch, depth: 1 },
        correlationId as any,
      );
      if (!cloneResult.ok) {
        throw new Error(`Could not get clone credentials: ${cloneResult.error.message}`);
      }

      const providerEnv = await this.loadProviderEnv(task.organizationId);
      const sandboxLimits = await this.loadSandboxLimits(task.organizationId);
      const taskSkills = await this.loadTaskSkills(task.organizationId, taskSkillIds, task.type === "audit");
      const taskConfigRaw = (task.config ?? {}) as Record<string, unknown>;
      const generatePlan = taskConfigRaw["generatePlan"] !== false;

      const taskContext: TaskContext = {
        taskId: taskId as any,
        runId: runId as any,
        correlationId: correlationId as any,
        organizationId: task.organizationId as any,
        projectId: task.projectId as any,
        repositoryId: task.repositoryId as any,
        worktreeId: worktreeId as any,
        sessionId: runId as any,
        userId: "agent" as any,
        description,
        taskType: task.type === "scaffolding" ? "scaffolding" : task.type === "audit" ? "audit" : "maintenance",
        requirementId: task.requirementId ?? undefined,
        skills: taskSkills,
        dataClassification: DataClassification.Internal,
        branch,
        baseCommit: baseSha,
        timeoutSeconds: sandboxLimits.maxTimeoutSeconds,
        maxBudgetInCents: maxBudgetInCents as any,
        model: modelOverride || AI_DEFAULTS.chat,
        provider: taskProvider,
        repositoryUrl: cloneResult.value.cloneUrl,
        environmentVariables: providerEnv,
        generatePlan,
      };

      const permissions: AgentPermissions = {
        allowedPaths: ["/workspace"],
        allowedCommands: [
          "npm",
          "npx",
          "node",
          "git",
          "cat",
          "ls",
          "cp",
          "mv",
          "rm",
          "echo",
        ],
        allowedNetworkDestinations: sandboxLimits.networkAllowlist,
        canModifyFiles: true,
        canExecuteCommands: true,
        canAccessNetwork: true,
      };

      const runtimeConfig: AgentRuntimeConfig = {
        runtime: runtimeName,
        version: registryEntry.version,
        hash: registryEntry.hash,
        image: "node:20-slim",
        tools: [],
        permissions,
        limits: {
          maxCpuCores: sandboxLimits.maxCpuCores,
          maxMemoryMb: sandboxLimits.maxMemoryMb,
          maxDiskMb: sandboxLimits.maxDiskMb,
          maxProcesses: sandboxLimits.maxProcesses,
          maxTimeoutSeconds: sandboxLimits.maxTimeoutSeconds,
        },
      };

      await this.checkpointService.save(agentRun.id, "runtime.start", {
        runtimeName, branch, baseSha: baseSha, maxBudgetInCents, timeoutSeconds: sandboxLimits.maxTimeoutSeconds,
      });

      const execPromise = runtime.executeTask(taskContext, runtimeConfig);

      const polling = (async () => {
        let lastTokens = -1;
        let lastCost = -1;
        let lastStepsSent = 0;
        const deadline = Date.now() + sandboxLimits.maxTimeoutSeconds * 1000 + 30_000;
        while (Date.now() < deadline) {
          await sleep(2000);
          const usageResult = await runtime.getUsage(taskId as TaskId, runId as RunId, correlationId as CorrelationId)
            .catch(() => ({ ok: false, error: undefined } as never));
          if (usageResult && usageResult.ok) {
            const { totalTokens, costInCents } = usageResult.value;
            if (totalTokens !== lastTokens || costInCents !== lastCost) {
              lastTokens = totalTokens;
              lastCost = costInCents;
              await this.prisma.agentRun.updateMany({
                where: { taskId, runId },
                data: { totalTokens, cost: costInCents as unknown as Prisma.Decimal },
              }).catch(() => {});
              this.eventService.emit({
                taskId,
                runId,
                status: "running",
                data: { totalTokens, costInCents },
              });
            }
          }

          // Streaming en vivo del progreso del agente (pasos, texto, tool-calls).
          const statusResult = await runtime.getStatus(taskId as TaskId, runId as RunId, correlationId as CorrelationId)
            .catch(() => ({ ok: false, error: undefined } as never));
          if (statusResult && statusResult.ok) {
            const steps = statusResult.value.stepLog ?? [];
            if (steps.length > lastStepsSent) {
              const newSteps = steps.slice(lastStepsSent);
              lastStepsSent = steps.length;
              this.eventService.emit({
                taskId,
                runId,
                status: "running",
                data: { steps: newSteps },
              });
            }
          }
        }
      })();

      const execResult = await execPromise;

      if (!execResult.ok) {
        throw new Error(
          `Agent execution failed: ${execResult.error.message}`,
        );
      }

      const result = execResult.value;
      await this.checkpointService.save(agentRun.id, "runtime.complete", {
        totalTokens: result.totalTokensUsed, totalCost: result.totalCostInCents, fileCount: result.fileOperations.length,
      });

      const budgetStop = checkBudget(taskContext, result.totalCostInCents);
      if (!budgetStop.passed) {
        throw new Error(budgetStop.reason ?? "Budget exceeded during execution");
      }

      await this.budgetService.recordUsage(
        task.organizationId,
        result.totalCostInCents,
      ).catch((err: unknown) => {
        this.eventService.emit({
          taskId,
          runId,
          status: "warning",
          data: { warning: `Failed to record budget usage: ${err instanceof Error ? err.message : String(err)}` },
        });
      });

      await this.transition(task.id, task.organizationId, "validating");

      if (result.fileOperations.length > 0) {
        const files = new Map<string, string>();
        for (const op of result.fileOperations) {
          files.set(op.path, op.content ?? `// Modified by InverAI agent\n`);
        }

        const commitResult = await gh.createCommit(
          owner,
          repoName,
          branch,
          `feat: ${this.buildTaskTitle(task, result.summary)}`,
          files,
          { name: "InverAI Agent", email: "agent@inverai.io" },
          correlationId as any,
        );

        if (!commitResult.ok) {
          throw new Error(`Commit failed: ${commitResult.error.message}`);
        }

        commitSha = commitResult.value.sha;
      }

      await this.transition(task.id, task.organizationId, "delivering");

      const fileChanges: FileChange[] = result.fileOperations.map(
        (f: FileOperation) => ({
          path: f.path,
          action: f.operation === "renamed" ? "modified" : (f.operation as FileChange["action"]),
          additions: f.linesAdded ?? 0,
          deletions: f.linesRemoved ?? 0,
        }),
      );

      const testResults: TestResult[] = result.toolExecutions
        .filter((t) => t.toolName === "test")
        .map((t) => ({
          name: t.toolName,
          status: t.success
            ? ("passed" as const)
            : ("failed" as const),
          duration: Math.max(0, t.endTime - t.startTime),
          error: t.errorMessage ?? undefined,
        }));

      const isAudit = task.type === "audit";

      let prUrl: string | null = null;
      let prNumber: number | null = null;

      if (!isAudit) {
        const prBody = buildPRBody({
          requirementRef: task.requirementId ?? owner,
          objective: task.requirement?.title || this.buildTaskTitle(task, result.summary),
          agentSummary: result.summary || undefined,
          plan: result.summary
            ? `Automated execution via ${runtimeName}`
            : "No plan available",
          files: fileChanges,
          testResults,
          risks: [],
          warnings: result.warnings ?? [],
          validationSteps: [
            "Review changed files for correctness",
            "Run tests locally if applicable",
            "Verify no sensitive information is exposed",
          ],
          model: modelOverride || AI_DEFAULTS.chat,
          skills: [],
          tools: (result.toolExecutions ?? []).map((t) => t.toolName),
          evidence: [],
          incomplete: [],
        });

        const prResult = await gh.createPullRequest(
          owner,
          repoName,
          {
            title: `[InverAI] ${this.buildTaskTitle(task, result.summary)}`,
            body: prBody,
            sourceBranch: branch,
            targetBranch: task.sourceBranch ?? defaultBranch,
            draft: true,
          },
          correlationId as any,
        );

        if (!prResult.ok) {
          throw new Error(`PR creation failed: ${prResult.error.message}`);
        }

        prUrl = prResult.value.htmlUrl;
        prNumber = prResult.value.number;

        await this.prisma.pullRequest.create({
          data: {
            taskId,
            repositoryId: task.repositoryId,
            githubPrNumber: prResult.value.number,
            title: prResult.value.title,
            body: prResult.value.body,
            branch,
            baseBranch: task.sourceBranch ?? defaultBranch,
            files: result.fileOperations.map((f) => f.path) as unknown as Prisma.InputJsonValue,
            status: "open",
            url: prResult.value.htmlUrl,
          },
        });
      }

      await this.prisma.agentRun.update({
        where: { id: agentRun.id },
        data: {
          status: "completed",
          finishedAt: new Date(),
          provider: taskProvider,
          model: modelOverride || AI_DEFAULTS.chat,
          totalTokens: result.totalTokensUsed,
          promptTokens: result.promptTokens,
          completionTokens: result.completionTokens,
          cost: result.totalCostInCents as unknown as Prisma.Decimal,
          artifacts: {
            prUrl,
            prNumber,
            summary: result.summary,
            report: isAudit ? result.summary : undefined,
            fileOperations: result.fileOperations,
            durationMs: result.durationMs,
          } as unknown as Prisma.InputJsonValue,
        },
      });

      await this.transition(task.id, task.organizationId, "success");

      // Etapa 3 — Corrección automática: si esta tarea es una auditoría que NO
      // cumple, re-lanzar el agente dev con el feedback del QA, con límite de
      // iteraciones para evitar loops infinitos.
      if (isAudit && this.taskQueue) {
        try {
          const taskConfig = (task.config ?? {}) as Record<string, unknown>;
          const auditOriginTaskId = taskConfig["auditOriginTaskId"] as string | undefined;
          const auditCorrectionCount = Number(taskConfig["auditCorrectionCount"] ?? 0);
          const auditTargetBranch = taskConfig["auditTargetBranch"] as string | undefined;
          const maxCorrections = 2;

          const verdictMatch = result.summary?.match(/VEREDICTO:\s*(APROBADO|CON_OBSERVACIONES|NO_CUMPLE)/i);
          // Default APROBADO: si el QA no emitió un veredicto claro, NO corregir.
          // Solo NO_CUMPLE dispara corrección (CON_OBSERVACIONES = cumple con mejoras).
          const verdict = verdictMatch?.[1]?.toUpperCase() ?? "APROBADO";

          // Solo re-lanzar si NO cumplió y no superamos el límite de correcciones.
          if (
            verdict === "NO_CUMPLE" &&
            auditCorrectionCount < maxCorrections &&
            auditTargetBranch
          ) {
            const feedback = `El agente de QA detectó que la implementación no cumple el requerimiento.\n\nVEREDICTO: ${verdict}\n\nReporte del QA:\n${result.summary}\n\nCorregí los problemas señalados en el reporte sobre la rama actual y vuelve a implementar SOLO lo que falta. No cambies lo que ya funciona.`;

            const correctionTask = await this.prisma.task.create({
              data: {
                organizationId: task.organizationId,
                projectId: task.projectId,
                repositoryId: task.repositoryId,
                requirementId: task.requirementId ?? null,
                type: "maintenance",
                status: "queued",
                config: {
                  description: feedback,
                  model: (taskConfig["model"] as string) ?? undefined,
                  provider: (taskConfig["provider"] as string) ?? undefined,
                  skillIds: (taskConfig["skillIds"] as string[]) ?? [],
                  auditOriginTaskId,
                  auditCorrectionCount: auditCorrectionCount + 1,
                  auditCorrectionOf: task.id,
                } as unknown as Prisma.InputJsonValue,
                limits: {} as unknown as Prisma.InputJsonValue,
                correlationId: `task-${Date.now()}-fix`,
                createdBy: task.createdBy ?? null,
                sourceBranch: auditTargetBranch,
                targetBranch: task.targetBranch ?? task.sourceBranch ?? null,
              },
            });
            await this.taskQueue.add("execute", { taskId: correctionTask.id });
            this.logger.log(
              `QA veredicto ${verdict} -> corrección ${correctionTask.id} encolada (intento ${auditCorrectionCount + 1}/${maxCorrections})`,
            );
          }
        } catch (err) {
          this.logger.warn(
            `No se pudo encolar corrección QA: ${err instanceof Error ? err.message : String(err)}`,
          );
        }
      }

      if (commitSha && this.graphifyQueue) {
        this.graphifyQueue.add("graphify-analysis", {
          organizationId: task.organizationId,
          projectId: task.projectId,
          repositoryId: task.repositoryId,
          commitSha,
          repoFullName: task.repository?.fullName ?? `${owner}/${repoName}`,
        }).catch((err: unknown) => {
          this.logger.warn(`No se pudo encolar graphify: ${err instanceof Error ? err.message : String(err)}`);
        });
      }

      // Etapa 2 — Loop QA-Dev: tras una tarea de desarrollo (modificación o
      // proyecto nuevo), encolar una auditoría sobre la rama del PR para
      // validar si se cumplió el requerimiento. No se encadena si la propia
      // tarea ya es una auditoría (evita loop infinito). Se propaga el contador
      // de correcciones para no resetear el límite entre corrección y auditoría.
      if (
        !isAudit &&
        prUrl &&
        this.taskQueue &&
        task.repositoryId
      ) {
        try {
          const parentConfig = (task.config ?? {}) as Record<string, unknown>;
          const inheritedCorrectionCount = Number(parentConfig["auditCorrectionCount"] ?? 0);
          const auditTask = await this.prisma.task.create({
            data: {
              organizationId: task.organizationId,
              projectId: task.projectId,
              repositoryId: task.repositoryId,
              requirementId: task.requirementId ?? null,
              type: "audit",
              status: "queued",
              config: {
                auditTargetBranch: branch,
                auditPrUrl: prUrl,
                auditOriginTaskId: task.id,
                auditCorrectionCount: inheritedCorrectionCount,
                model: (parentConfig["model"] as string) ?? undefined,
                provider: (parentConfig["provider"] as string) ?? undefined,
                description: `Realizá una auditoría de QA del pull request ${prUrl} en la rama ${branch}.\n\nContexto del requerimiento original:\n${task.requirement?.title ?? ""}\n${task.requirement?.description ?? ""}\n\nVerificá que la implementación cumpla el requerimiento. Producí un REPORTE de auditoría con hallazgos y terminá con la última línea: VEREDICTO: APROBADO, CON_OBSERVACIONES o NO_CUMPLE.`,
              } as unknown as Prisma.InputJsonValue,
              limits: {} as unknown as Prisma.InputJsonValue,
              correlationId: `task-${Date.now()}-qa`,
              createdBy: task.createdBy ?? null,
              sourceBranch: branch,
              targetBranch: task.sourceBranch ?? defaultBranch,
            },
          });
          await this.taskQueue.add("execute", { taskId: auditTask.id });
          this.logger.log(`QA audit ${auditTask.id} encolada para el PR ${prUrl} (tarea ${task.id})`);
        } catch (err) {
          this.logger.warn(
            `No se pudo encolar auditoría QA: ${err instanceof Error ? err.message : String(err)}`,
          );
        }
      }

      if (task.createdBy) {
        await this.notificationService.notify({
          orgId: task.organizationId,
          userId: task.createdBy,
          type: "task.completed",
          title: "Tarea completada",
          body: prUrl ? `PR listo: ${prUrl}` : "Auditoría completada",
          resourceType: "task",
          resourceId: task.id,
        });
      }

      this.eventService.emit({
        taskId,
        runId,
        status: "success",
        data: {
          prUrl: prUrl ?? undefined,
          branch,
          summary: result.summary,
        },
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unknown error";

      this.logger.error(`Task ${taskId} failed (run ${runId}): ${message}`);

      await this.failTask(task.id, task.organizationId, message);

      await this.prisma.agentRun
        .update({
          where: { id: agentRun.id },
          data: {
            status: "failed",
            error: message,
            finishedAt: new Date(),
          },
        })
        .catch(() => {});

      if (task.createdBy) {
        await this.notificationService.notify({
          orgId: task.organizationId,
          userId: task.createdBy,
          type: "task.failed",
          title: "Tarea falló",
          body: message,
          resourceType: "task",
          resourceId: task.id,
        });
      }

      this.eventService.emit({
        taskId,
        runId,
        status: "failed",
        error: message,
      });
    } finally {
      await this.lockService
        .release(worktreeId, taskId, correlationId as any)
        .catch(() => {});
    }
  }

  private async transition(
    id: string,
    organizationId: string,
    status: string,
  ): Promise<void> {
    await this.prisma.task.updateMany({
      where: { id, organizationId },
      data: { status },
    });

    this.eventService.emit({ taskId: id, status });
  }

  async resumeTask(taskId: string, runId: string): Promise<void> {
    const checkpoint = await this.checkpointService.findByTask(taskId);
    if (!checkpoint?.checkpoint) {
      this.logger.warn(`No checkpoint found for task ${taskId}, starting fresh`);
      await this.executeTask(taskId, runId);
      return;
    }

    this.logger.log(`Resuming task ${taskId} from phase: ${checkpoint.checkpoint.phase}`);
    const phase = checkpoint.checkpoint.phase;

    if (phase === "runtime.start" || phase === "runtime.complete") {
      const task = await this.prisma.task.findUnique({
        where: { id: taskId },
        select: { status: true },
      });
      if (task && task.status !== "failed" && task.status !== "queued") {
        this.logger.warn(`Task ${taskId} is in state ${task.status}, cannot resume`);
        return;
      }
      await this.checkpointService.clear(checkpoint.id);
    }

    await this.executeTask(taskId, runId);
  }

  private async failTask(
    id: string,
    organizationId: string,
    error: string,
  ): Promise<void> {
    await this.prisma.task.updateMany({
      where: { id, organizationId },
      data: { status: "failed" },
    });

    this.eventService.emit({ taskId: id, status: "failed", error });
  }
}
