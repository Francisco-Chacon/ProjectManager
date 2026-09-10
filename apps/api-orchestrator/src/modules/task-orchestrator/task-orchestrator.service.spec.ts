import { Test, TestingModule } from "@nestjs/testing";
import {
  TaskOrchestratorService,
  RUNTIME_PORT_TOKEN,
} from "./task-orchestrator.service";
import { GitProviderRegistry } from "./git-provider.registry";
import { EventService } from "./event.service";
import { RedisLockService } from "./redis-lock.service";
import { CheckpointService } from "../checkpoint/checkpoint.service";
import { BudgetService } from "../budgets/budget.service";
import { NotificationService } from "../notifications/notification.service";
import { SettingsService } from "../settings/settings.service";
import { GitHubUserTokenSource } from "../user-provider-keys/github-token-source";
import { CryptoService } from "../../common/crypto.service";
import { PrismaService } from "../../common/database/prisma.service";
import type {
  AgentRuntimePort,
  GitHostingPort,
  Result,
  TaskResult,
} from "@inverai/contracts";
import { AppError } from "@inverai/contracts";

function okResult<T>(value: T): Result<T> {
  return { ok: true, value };
}

function errResult<T>(msg: string): Result<T> {
  return { ok: false, error: new AppError("TEST_ERROR", msg) };
}

type MockPrisma = {
  [K in keyof PrismaService]: PrismaService[K] extends (...args: infer A) => infer R
    ? jest.Mock<R, A>
    : jest.Mocked<PrismaService[K]>;
};

function mockPrisma(): MockPrisma {
  return {
    task: { findUnique: jest.fn(), updateMany: jest.fn() } as any,
    agentRun: { create: jest.fn(), update: jest.fn() } as any,
    pullRequest: { create: jest.fn() } as any,
    $connect: jest.fn(),
    $disconnect: jest.fn(),
    $on: jest.fn(),
    $use: jest.fn(),
    $extends: jest.fn(),
    $transaction: jest.fn(),
    $queryRaw: jest.fn(),
    $executeRaw: jest.fn(),
    $queryRawUnsafe: jest.fn(),
    $executeRawUnsafe: jest.fn(),
    $metrics: jest.fn() as any,
  } as any;
}

type MockGitHostingPort = {
  [K in keyof GitHostingPort]: jest.Mock;
};

/** @deprecated Use MockGitHostingPort */
type MockGitHubPort = MockGitHostingPort;

function mockGitHosting(): MockGitHostingPort {
  return {
    getBranchSha: jest.fn(),
    createBranch: jest.fn(),
    createCommit: jest.fn(),
    createPullRequest: jest.fn(),
    getPullRequest: jest.fn(),
    createIssue: jest.fn(),
    getIssue: jest.fn(),
    searchIssues: jest.fn(),
    createComment: jest.fn(),
    getChecksStatus: jest.fn(),
    listBranches: jest.fn(),
    cloneRepository: jest.fn(),
  };
}

function mockRuntime(): jest.Mocked<AgentRuntimePort> {
  return {
    executeTask: jest.fn(),
    getStatus: jest.fn(),
    getUsage: jest.fn(),
    cancelTask: jest.fn(),
    registerRuntime: jest.fn(),
    verifyRuntime: jest.fn(),
  };
}

function mockLockService(): jest.Mocked<RedisLockService> {
  return {
    acquire: jest.fn(),
    release: jest.fn(),
    isLocked: jest.fn(),
    extend: jest.fn(),
    getLockInfo: jest.fn().mockResolvedValue(okResult(null)),
  } as unknown as jest.Mocked<RedisLockService>;
}

function mockBudgetService(): jest.Mocked<BudgetService> {
  return {
    checkBudget: jest.fn(),
    recordUsage: jest.fn(),
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  } as unknown as jest.Mocked<BudgetService>;
}

function makeTask(overrides?: Record<string, unknown>) {
  return {
    id: "task-1",
    organizationId: "org-1",
    projectId: "proj-1",
    repositoryId: "repo-1",
    requirementId: "req-1",
    type: "modification",
    status: "queued",
    branch: null,
    sourceBranch: null,
    targetBranch: null,
    baseCommit: null,
    plan: null,
    config: {},
    limits: {},
    environmentId: null,
    correlationId: "corr-1",
    createdBy: "user-1",
    error: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    repository: {
      id: "repo-1",
      fullName: "owner-1/repo-1",
      defaultBranch: "main",
      url: "https://github.com/owner-1/repo-1",
    },
    requirement: {
      id: "req-1",
      description: "Add login feature",
    },
    project: { id: "proj-1" },
    ...overrides,
  };
}

function makeTaskResult(): TaskResult {
  return {
    taskId: "task-1" as any,
    runId: "run-1" as any,
    status: "completed",
    summary: "Added login feature with JWT auth",
    fileOperations: [
      { path: "src/auth.ts", operation: "modified", linesAdded: 50, linesRemoved: 10 },
      { path: "src/login.tsx", operation: "created", linesAdded: 120, linesRemoved: 0 },
    ],
    toolExecutions: [
      { toolName: "test", startTime: 0, endTime: 100, success: true },
    ],
    branch: "agent/task-1",
    errors: [],
    warnings: [],
    durationMs: 45000,
    totalTokensUsed: 2500,
    totalCostInCents: 5 as any,
    startedAt: new Date().toISOString() as any,
    completedAt: new Date().toISOString() as any,
  };
}

describe("TaskOrchestratorService", () => {
  let service: TaskOrchestratorService;
  let prisma: MockPrisma;
  let events: EventService;
  let lock: ReturnType<typeof mockLockService>;
  let github: MockGitHubPort;
  let runtime: ReturnType<typeof mockRuntime>;
  let budget: jest.Mocked<BudgetService>;

  function run(taskId: string) {
    return service.executeTask(taskId, "run-1");
  }

  function setupHappyPath() {
    const task = makeTask();
    prisma.task.findUnique.mockResolvedValue(task);
    prisma.agentRun.create.mockResolvedValue({ id: "run-1" } as any);
    lock.acquire.mockResolvedValue(okResult({
      lockId: "lock:wt-1", resource: "wt-1", ownerId: "task-1",
      acquiredAt: new Date().toISOString() as any,
      ttlMs: 1800000,
      expiresAt: new Date(Date.now() + 1800000).toISOString() as any,
    }));
    github.getBranchSha.mockResolvedValue(okResult("abc123"));
    github.createBranch.mockResolvedValue(okResult({
      name: "agent/task-1", sha: "def456", baseRef: "abc123",
      isDefault: false, isProtected: false,
    }));
    github.cloneRepository.mockResolvedValue(okResult({
      token: "short-lived-token",
      cloneUrl: "https://x-access-token:short-lived-token@github.com/owner-1/repo-1.git",
      expiresAt: new Date(Date.now() + 55 * 60 * 1000).toISOString() as any,
    }));
    runtime.executeTask.mockResolvedValue(okResult(makeTaskResult()));
    github.createCommit.mockResolvedValue(okResult({
      sha: "ghi789", message: "feat: test", author: { name: "Agent", email: "a@b.com" },
      branch: "agent/task-1", createdAt: new Date().toISOString() as any,
      files: ["src/auth.ts", "src/login.tsx"], additions: 170, deletions: 10,
    }));
    github.createPullRequest.mockResolvedValue(okResult({
      id: 1, number: 42, title: "[InverAI] test", body: "PR body",
      status: "open", sourceBranch: "agent/task-1", targetBranch: "main",
      author: { name: "Agent", email: "a@b.com" },
      createdAt: new Date().toISOString() as any,
      updatedAt: new Date().toISOString() as any,
      htmlUrl: "https://github.com/pr/42",
      checksPassed: false, hasApproval: false, isMergeable: true,
      reviewers: [], labels: [],
    }));
    lock.release.mockResolvedValue(okResult(undefined));
    prisma.agentRun.update.mockResolvedValue({} as any);
    prisma.pullRequest.create.mockResolvedValue({} as any);
    return task;
  }

  function mockCheckpoint(): CheckpointService {
    return {
      save: jest.fn().mockResolvedValue(undefined),
      get: jest.fn().mockResolvedValue(null),
      clear: jest.fn().mockResolvedValue(undefined),
      findByTask: jest.fn().mockResolvedValue(null),
    } as any as CheckpointService;
  }

  beforeEach(async () => {
    prisma = mockPrisma();
    lock = mockLockService();
    github = mockGitHosting();
    runtime = mockRuntime();
    budget = mockBudgetService();
    budget.checkBudget.mockResolvedValue({ amount: 10000, remaining: 9500, fits: true, budgets: [] });
    budget.recordUsage.mockResolvedValue({} as any);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TaskOrchestratorService,
        EventService,
        { provide: PrismaService, useValue: prisma },
        { provide: RedisLockService, useValue: lock },
        { provide: CheckpointService, useValue: mockCheckpoint() },
        { provide: GitProviderRegistry, useValue: { resolve: jest.fn().mockResolvedValue(github) } },
        { provide: RUNTIME_PORT_TOKEN, useValue: runtime },
        { provide: BudgetService, useValue: budget },
        {
          provide: NotificationService,
          useValue: { notify: jest.fn().mockResolvedValue(undefined) },
        },
        {
          provide: SettingsService,
          useValue: { getRawValue: jest.fn().mockResolvedValue(null) },
        },
        {
          provide: GitHubUserTokenSource,
          useValue: { resolve: jest.fn().mockResolvedValue(null), store: jest.fn(), revoke: jest.fn() },
        },
        {
          provide: CryptoService,
          useValue: { decrypt: jest.fn().mockReturnValue(""), encrypt: jest.fn().mockReturnValue(Buffer.from("")), mask: jest.fn().mockReturnValue("****") },
        },
      ],
    }).compile();

    service = module.get<TaskOrchestratorService>(TaskOrchestratorService);
    events = module.get<EventService>(EventService);
  });

  describe("happy path", () => {
    it("completes the full pipeline: queued → success", async () => {
      setupHappyPath();

      await run("task-1");

      expect(github.createBranch).toHaveBeenCalled();
      expect(github.createPullRequest).toHaveBeenCalled();
      expect(lock.acquire).toHaveBeenCalled();
      expect(lock.release).toHaveBeenCalled();
      const updateCalls = prisma.task.updateMany.mock.calls;
      const lastUpdate = updateCalls[updateCalls.length - 1];
      expect(lastUpdate?.[0]).toMatchObject({ data: { status: "success" } });
    });

    it("calls executeTask on the runtime adapter", async () => {
      setupHappyPath();
      await run("task-1");
      expect(runtime.executeTask).toHaveBeenCalled();
    });

    it("creates a pull request with draft flag", async () => {
      setupHappyPath();
      await run("task-1");
      expect(github.createPullRequest).toHaveBeenCalledWith(
        "owner-1", "repo-1",
        expect.objectContaining({ draft: true }),
        expect.any(String),
      );
    });
  });

  describe("error handling", () => {
    it("does nothing when task is not found", async () => {
      prisma.task.findUnique.mockResolvedValue(null);

      await run("nonexistent");

      expect(lock.acquire).not.toHaveBeenCalled();
      expect(github.createBranch).not.toHaveBeenCalled();
    });

    it("does nothing when task is not queued", async () => {
      prisma.task.findUnique.mockResolvedValue(makeTask({ status: "running" }));

      await run("task-1");

      expect(lock.acquire).not.toHaveBeenCalled();
    });

    it("handles lock acquisition failure gracefully", async () => {
      setupHappyPath();
      lock.acquire.mockResolvedValue(errResult("Resource is already locked"));

      await run("task-1");

      const updateCalls = prisma.task.updateMany.mock.calls;
      const lastUpdate = updateCalls[updateCalls.length - 1];
      expect(lastUpdate?.[0]).toMatchObject({ data: { status: "failed" } });
    });

    it("handles runtime execution failure", async () => {
      setupHappyPath();
      runtime.executeTask.mockResolvedValue(errResult("Runtime unavailable"));

      await run("task-1");

      expect(prisma.task.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ data: { status: "failed" } }),
      );
    });

    it("releases lock even after failure", async () => {
      setupHappyPath();
      github.getBranchSha.mockResolvedValue(errResult("API error"));

      await run("task-1");

      expect(lock.release).toHaveBeenCalled();
    });
  });

  describe("pipeline transitions", () => {
    it("emits preparing and failed events on error", (done) => {
      setupHappyPath();
      github.getBranchSha.mockResolvedValue(errResult("fail fast"));

      const statuses: string[] = [];
      events.observe("task-1").subscribe({
        next: (e) => {
          statuses.push(e.status);
          if (e.status === "failed") {
            expect(statuses).toContain("preparing");
            expect(statuses).toContain("failed");
            done();
          }
        },
      });

      run("task-1");
    });

    it("emits success event on completion", (done) => {
      setupHappyPath();

      events.observe("task-1").subscribe({
        next: (e) => {
          if (e.status === "success") {
            expect(e.data).toBeDefined();
            expect(e.data!["prUrl"]).toBe("https://github.com/pr/42");
            done();
          }
        },
      });

      run("task-1");
    });
  });
});
