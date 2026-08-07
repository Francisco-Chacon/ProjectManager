import { Injectable } from "@nestjs/common";
import Redis from "ioredis";
import type {
  LockPort,
  LockInfo,
  LockOptions,
  CorrelationId,
  Result,
} from "@inverai/contracts";
import { AppError } from "@inverai/contracts";

@Injectable()
export class RedisLockService implements LockPort {
  private readonly redis: Redis;

  constructor() {
    this.redis = new Redis({
      host: process.env["REDIS_HOST"] || "localhost",
      port: Number(process.env["REDIS_PORT"] ?? 6379),
      password: process.env["REDIS_PASSWORD"] ?? undefined,
      lazyConnect: true,
    });
    this.redis.connect().catch(() => {});
  }

  async acquire(
    resource: string,
    ownerId: string,
    options: LockOptions,
    _correlationId: CorrelationId,
  ): Promise<Result<LockInfo>> {
    const lockKey = `lock:${resource}`;
    const userId = options.metadata?.userId ?? "unknown";
    const lockValue = `${ownerId}:${userId}:${Date.now()}`;

    const acquired = await this.redis.set(
      lockKey,
      lockValue,
      "PX",
      options.ttlMs,
      "NX",
    );

    if (acquired !== "OK") {
      return {
        ok: false,
        error: new AppError("LOCK_ACQUIRE_FAILED", `Resource ${resource} is already locked`),
      };
    }

    return {
      ok: true,
      value: {
        lockId: lockKey,
        resource,
        ownerId,
        acquiredAt: new Date().toISOString() as LockInfo["acquiredAt"],
        ttlMs: options.ttlMs,
        expiresAt: new Date(
          Date.now() + options.ttlMs,
        ).toISOString() as LockInfo["expiresAt"],
        metadata: options.metadata,
      },
    };
  }

  async release(
    resource: string,
    ownerId: string,
    _correlationId: CorrelationId,
  ): Promise<Result<void>> {
    const lockKey = `lock:${resource}`;
    const value = await this.redis.get(lockKey);

    if (!value) return { ok: true, value: undefined };

    const [currentOwner] = value.split(":");
    if (currentOwner !== ownerId) {
      return {
        ok: false,
        error: new AppError("LOCK_RELEASE_FAILED", `Not the lock owner for ${resource}`),
      };
    }

    await this.redis.del(lockKey);
    return { ok: true, value: undefined };
  }

  async isLocked(
    resource: string,
    _correlationId: CorrelationId,
  ): Promise<Result<boolean>> {
    const exists = await this.redis.exists(`lock:${resource}`);
    return { ok: true, value: exists === 1 };
  }

  async extend(
    resource: string,
    ownerId: string,
    additionalTtlMs: number,
    _correlationId: CorrelationId,
  ): Promise<Result<LockInfo>> {
    const lockKey = `lock:${resource}`;
    const value = await this.redis.get(lockKey);

    if (!value) {
      return { ok: false, error: new AppError("LOCK_NOT_FOUND", `No lock found for ${resource}`) };
    }

    const [currentOwner] = value.split(":");
    if (currentOwner !== ownerId) {
      return {
        ok: false,
        error: new AppError("LOCK_RELEASE_FAILED", `Not the lock owner for ${resource}`),
      };
    }

    await this.redis.pexpire(lockKey, additionalTtlMs);

    return {
      ok: true,
      value: {
        lockId: lockKey,
        resource,
        ownerId,
        acquiredAt: new Date().toISOString() as LockInfo["acquiredAt"],
        ttlMs: additionalTtlMs,
        expiresAt: new Date(
          Date.now() + additionalTtlMs,
        ).toISOString() as LockInfo["expiresAt"],
      },
    };
  }

  async getLockInfo(
    resource: string,
    _correlationId: CorrelationId,
  ): Promise<Result<LockInfo | null>> {
    const lockKey = `lock:${resource}`;
    const value = await this.redis.get(lockKey);

    if (!value) return { ok: true, value: null };

    const parts = value.split(":");
    const ownerId = parts[0] ?? "";
    const userId = parts[1] ?? "";
    const ttl = await this.redis.pttl(lockKey);

    return {
      ok: true,
      value: {
        lockId: lockKey,
        resource,
        ownerId,
        acquiredAt: new Date().toISOString() as LockInfo["acquiredAt"],
        ttlMs: ttl > 0 ? ttl : 0,
        expiresAt: new Date(
          Date.now() + (ttl > 0 ? ttl : 0),
        ).toISOString() as LockInfo["expiresAt"],
        metadata: userId ? { userId, taskId: ownerId as any, runId: "" as any, repositoryId: "" as any, branch: "", worktreeId: resource as any } : undefined,
      },
    };
  }
}
