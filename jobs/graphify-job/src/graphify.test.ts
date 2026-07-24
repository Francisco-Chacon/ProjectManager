import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import type { ObjectStoragePort, Result, StoredFile, SignedUrlOptions, AllowedMimeType, UploadOptions, CorrelationId, ISODateTime } from "@inverai/contracts";
import { GraphifyService, type GraphifyDependencies, type GraphifyDatabase } from "./graphify.service";

const now = new Date().toISOString() as ISODateTime;
const cid = "test-cid" as CorrelationId;

const mockStorage: ObjectStoragePort = {
  upload: async (_key: string, _content: Buffer, _mime: AllowedMimeType, _opts: UploadOptions, _cid: CorrelationId): Promise<Result<StoredFile>> => {
    return { ok: true, value: { key: _key, bucket: _opts.bucket, size: _content.length, mimeType: _mime, sha256Hash: "abc", dataClassification: "internal" as never, createdAt: now, updatedAt: now, isPublic: false, metadata: {} } };
  },
  download: async (_key: string, _bucket: string, _cid: CorrelationId): Promise<Result<Buffer>> => ({ ok: true, value: Buffer.from("") }),
  delete: async (_key: string, _bucket: string, _cid: CorrelationId): Promise<Result<void>> => ({ ok: true, value: undefined }),
  exists: async (_key: string, _bucket: string, _cid: CorrelationId): Promise<Result<boolean>> => ({ ok: true, value: true }),
  getMetadata: async (_key: string, _bucket: string, _cid: CorrelationId): Promise<Result<StoredFile>> => {
    return { ok: true, value: { key: "", bucket: "", size: 0, mimeType: "text/plain" as AllowedMimeType, sha256Hash: "", dataClassification: "public" as never, createdAt: now, updatedAt: now, isPublic: false, metadata: {} } };
  },
  getSignedUrl: async (_key: string, _bucket: string, _opts: SignedUrlOptions, _cid: CorrelationId): Promise<Result<string>> => {
    return { ok: true, value: "http://example.com/file" };
  },
};

void describe("GraphifyService", () => {
  const mockDb: GraphifyDatabase = {
    findLatestGraph: async () => null,
    saveGraphMetadata: async () => {},
  };

  void it("shouldRegenerate returns true when no previous graph", async () => {
    const deps: GraphifyDependencies = { objectStorage: mockStorage, db: mockDb };
    const svc = new GraphifyService(deps);
    const result = await svc.shouldRegenerate("proj-1" as never, "repo-1" as never, "abc123");
    assert.strictEqual(result, true);
  });

  void it("shouldRegenerate returns true when commit changed", async () => {
    const dbWithGraph: GraphifyDatabase = {
      findLatestGraph: async () => ({
        projectId: "proj-1" as never,
        repositoryId: "repo-1" as never,
        commitSha: "old-commit",
        generatedAt: "2024-01-01T00:00:00.000Z",
        nodeCount: 10,
        edgeCount: 5,
        inferenceCount: 2,
        storageKey: "graphs/proj-1/repo-1/old-commit.json",
      }),
      saveGraphMetadata: async () => {},
    };
    const deps: GraphifyDependencies = { objectStorage: mockStorage, db: dbWithGraph };
    const svc = new GraphifyService(deps);
    const result = await svc.shouldRegenerate("proj-1" as never, "repo-1" as never, "new-commit");
    assert.strictEqual(result, true);
  });

  void it("shouldRegenerate returns false when commit unchanged", async () => {
    const dbWithGraph: GraphifyDatabase = {
      findLatestGraph: async () => ({
        projectId: "proj-1" as never,
        repositoryId: "repo-1" as never,
        commitSha: "abc123",
        generatedAt: "2024-01-01T00:00:00.000Z",
        nodeCount: 10,
        edgeCount: 5,
        inferenceCount: 2,
        storageKey: "graphs/proj-1/repo-1/abc123.json",
      }),
      saveGraphMetadata: async () => {},
    };
    const deps: GraphifyDependencies = { objectStorage: mockStorage, db: dbWithGraph };
    const svc = new GraphifyService(deps);
    const result = await svc.shouldRegenerate("proj-1" as never, "repo-1" as never, "abc123");
    assert.strictEqual(result, false);
  });

  void it("generateGraph produces result for empty workspace", async () => {
    const deps: GraphifyDependencies = { objectStorage: mockStorage, db: mockDb };
    const svc = new GraphifyService(deps);
    const result = await svc.generateGraph("org-1" as never, "proj-1" as never, "repo-1" as never, "abc123");
    assert.ok(result.metadata.nodeCount >= 0);
    assert.strictEqual(result.metadata.commitSha, "abc123");
  });
});
