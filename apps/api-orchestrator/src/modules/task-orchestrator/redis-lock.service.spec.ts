import { Test, TestingModule } from "@nestjs/testing";
import { RedisLockService } from "./redis-lock.service";

const mockRedisInstance = {
  set: jest.fn(),
  get: jest.fn(),
  del: jest.fn(),
  exists: jest.fn(),
  pexpire: jest.fn(),
  pttl: jest.fn(),
  connect: jest.fn().mockResolvedValue(undefined),
};

jest.mock("ioredis", () => ({
  __esModule: true,
  default: jest.fn(() => mockRedisInstance),
}));

describe("RedisLockService", () => {
  let service: RedisLockService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [RedisLockService],
    }).compile();

    service = module.get<RedisLockService>(RedisLockService);
  });

  describe("acquire", () => {
    it("acquires a lock successfully", async () => {
      mockRedisInstance.set.mockResolvedValue("OK");

      const result = await service.acquire("resource-1", "owner-1", {
        ttlMs: 30000,
      }, "corr-1" as any);

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.resource).toBe("resource-1");
        expect(result.value.ownerId).toBe("owner-1");
        expect(result.value.ttlMs).toBe(30000);
        expect(result.value.lockId).toBe("lock:resource-1");
      }
    });

    it("fails when resource is already locked", async () => {
      mockRedisInstance.set.mockResolvedValue(null);

      const result = await service.acquire(
        "resource-1",
        "owner-2",
        { ttlMs: 30000 },
        "corr-1" as any,
      );

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.message).toContain("already locked");
      }
    });

    it("includes metadata when provided", async () => {
      mockRedisInstance.set.mockResolvedValue("OK");

      const metadata = {
        taskId: "task-1" as any,
        runId: "run-1" as any,
        userId: "user-1",
        repositoryId: "repo-1" as any,
        branch: "agent/task-1",
        worktreeId: "worktree-1" as any,
      };

      const result = await service.acquire(
        "worktree-1",
        "owner-1",
        { ttlMs: 60000, metadata },
        "corr-1" as any,
      );

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.metadata).toEqual(metadata);
      }
    });

    it("calls Redis SET with NX and PX options", async () => {
      mockRedisInstance.set.mockResolvedValue("OK");

      await service.acquire("my-resource", "owner-1", {
        ttlMs: 30000,
      }, "corr-1" as any);

      expect(mockRedisInstance.set).toHaveBeenCalledWith(
        "lock:my-resource",
        expect.stringContaining("owner-1"),
        "PX",
        30000,
        "NX",
      );
    });
  });

  describe("release", () => {
    it("releases a lock owned by the caller", async () => {
      mockRedisInstance.get.mockResolvedValue("owner-1:12345");
      mockRedisInstance.del.mockResolvedValue(1);

      const result = await service.release("resource-1", "owner-1", "corr-1" as any);
      expect(result.ok).toBe(true);
      expect(mockRedisInstance.del).toHaveBeenCalledWith("lock:resource-1");
    });

    it("fails when caller does not own the lock", async () => {
      mockRedisInstance.get.mockResolvedValue("owner-2:12345");

      const result = await service.release("resource-1", "owner-1", "corr-1" as any);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.message).toContain("Not the lock owner");
      }
    });

    it("succeeds when no lock exists", async () => {
      mockRedisInstance.get.mockResolvedValue(null);

      const result = await service.release("resource-1", "owner-1", "corr-1" as any);
      expect(result.ok).toBe(true);
    });
  });

  describe("isLocked", () => {
    it("returns true when lock exists", async () => {
      mockRedisInstance.exists.mockResolvedValue(1);
      const result = await service.isLocked("resource-1", "corr-1" as any);
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.value).toBe(true);
    });

    it("returns false when no lock exists", async () => {
      mockRedisInstance.exists.mockResolvedValue(0);
      const result = await service.isLocked("resource-1", "corr-1" as any);
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.value).toBe(false);
    });
  });

  describe("extend", () => {
    it("extends a lock owned by the caller", async () => {
      mockRedisInstance.get.mockResolvedValue("owner-1:12345");
      mockRedisInstance.pexpire.mockResolvedValue(1);

      const result = await service.extend("resource-1", "owner-1", 60000, "corr-1" as any);
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.value.ttlMs).toBe(60000);
      expect(mockRedisInstance.pexpire).toHaveBeenCalledWith("lock:resource-1", 60000);
    });

    it("fails when no lock exists", async () => {
      mockRedisInstance.get.mockResolvedValue(null);

      const result = await service.extend("resource-1", "owner-1", 60000, "corr-1" as any);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.message).toContain("No lock found");
    });

    it("fails when caller does not own the lock", async () => {
      mockRedisInstance.get.mockResolvedValue("owner-2:12345");
      const result = await service.extend("resource-1", "owner-1", 60000, "corr-1" as any);
      expect(result.ok).toBe(false);
    });
  });

  describe("getLockInfo", () => {
    it("returns lock info when lock exists", async () => {
      mockRedisInstance.get.mockResolvedValue("owner-1:12345");
      mockRedisInstance.pttl.mockResolvedValue(15000);

      const result = await service.getLockInfo("resource-1", "corr-1" as any);
      expect(result.ok).toBe(true);
      if (result.ok && result.value) {
        expect(result.value.resource).toBe("resource-1");
        expect(result.value.ownerId).toBe("owner-1");
        expect(result.value.ttlMs).toBe(15000);
      }
    });

    it("returns null when no lock exists", async () => {
      mockRedisInstance.get.mockResolvedValue(null);
      const result = await service.getLockInfo("resource-1", "corr-1" as any);
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.value).toBeNull();
    });
  });
});
