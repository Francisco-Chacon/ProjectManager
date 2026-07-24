import { Test, TestingModule } from "@nestjs/testing";
import { MemoryService, isValidTransition } from "./memory.service";
import { PrismaService } from "../../common/database/prisma.service";

const ORG_A = "org-alpha-0001";
const ORG_B = "org-beta-0002";
const PROJ_1 = "proj-001";
const PROJ_2 = "proj-002";
const USER_REVIEWER = "user-reviewer-003";

function mockPrisma() {
  const store = new Map<string, any>();
  let counter = 0;

  return {
    memory: {
      create: jest.fn(({ data }: any) => {
        counter++;
        const id = `mem-${String(counter).padStart(4, "0")}`;
        const record = { id, ...data, createdAt: new Date(), updatedAt: new Date() };
        store.set(id, record);
        return record;
      }),
      findFirst: jest.fn(({ where }: any) => {
        for (const record of store.values()) {
          let match = true;
          for (const [k, v] of Object.entries(where ?? {})) {
            if (k === "organizationId" && record.organizationId !== v) match = false;
            if (k === "id" && record.id !== v) match = false;
            if (k === "status" && record.status !== v) match = false;
          }
          if (match) return record;
        }
        return null;
      }),
      findMany: jest.fn(({ where }: any) => {
        let results = [...store.values()];
        if (where?.organizationId) {
          results = results.filter((r) => r.organizationId === where.organizationId);
        }
        if (where?.id?.in) {
          results = results.filter((r) => where.id.in.includes(r.id));
        }
        if (where?.status) {
          if (typeof where.status === "object" && where.status.notIn) {
            results = results.filter((r) => !where.status.notIn.includes(r.status));
          } else {
            results = results.filter((r) => r.status === where.status);
          }
        }
        if (where?.type) results = results.filter((r) => r.type === where.type);
        if (where?.projectId) results = results.filter((r) => r.projectId === where.projectId);
        if (where?.searchText?.contains) {
          results = results.filter(
            (r) => r.searchText?.toLowerCase().includes(where.searchText.contains.toLowerCase()),
          );
        }
        results.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        if (where?.skip) results = results.slice(where.skip);
        if (where?.take) results = results.slice(0, where.take);
        return results;
      }),
      count: jest.fn(({ where }: any) => {
        let results = [...store.values()];
        if (where?.organizationId) results = results.filter((r) => r.organizationId === where.organizationId);
        if (where?.status) {
          if (typeof where.status === "object" && where.status.notIn) {
            results = results.filter((r) => !where.status.notIn.includes(r.status));
          }
        }
        return results.length;
      }),
      update: jest.fn(({ where, data }: any) => {
        const record = store.get(where.id);
        if (!record) return null;
        const updated = { ...record, ...data, updatedAt: new Date() };
        store.set(where.id, updated);
        return updated;
      }),
      updateMany: jest.fn(({ where, data }: any) => {
        let count = 0;
        for (const [id, record] of store) {
          let match = true;
          for (const [k, v] of Object.entries(where ?? {})) {
            if (k === "organizationId" && record.organizationId !== v) match = false;
            if (k === "id" && record.id !== v) match = false;
            if (k === "expiresAt" && (v as any).lte && new Date(record.expiresAt) > new Date((v as any).lte)) match = false;
            if (k === "status" && (v as any).not && record.status === (v as any).not) match = false;
          }
          if (match) {
            store.set(id, { ...record, ...data, updatedAt: new Date() });
            count++;
          }
        }
        return { count };
      }),
      deleteMany: jest.fn(({ where }: any) => {
        let count = 0;
        for (const [id, record] of store) {
          let match = true;
          for (const [k, v] of Object.entries(where ?? {})) {
            if (k === "organizationId" && record.organizationId !== v) match = false;
            if (k === "id" && record.id !== v) match = false;
          }
          if (match) {
            store.delete(id);
            count++;
          }
        }
        return { count };
      }),
    },
    $queryRawUnsafe: jest.fn().mockResolvedValue([]),
    $disconnect: jest.fn(),
  };
}

describe("MemoryService (real)", () => {
  let service: MemoryService;
  let prisma: ReturnType<typeof mockPrisma>;

  beforeEach(async () => {
    prisma = mockPrisma();
    const module: TestingModule = await Test.createTestingModule({
      providers: [MemoryService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = module.get(MemoryService);
  });

  describe("capture", () => {
    it("should create a memory with captured status", async () => {
      const result = await service.capture(ORG_A, {
        type: "semantic",
        title: "RLS Policy",
        content: "All queries must filter by organization_id",
        projectId: PROJ_1,
      });

      expect(result).toBeDefined();
      expect(result.id).toBeDefined();
      expect(result.status).toBe("captured");
      expect(result.organizationId).toBe(ORG_A);
      expect(result.projectId).toBe(PROJ_1);
      expect(result.version).toBe(1);
    });

    it("should set default confidence to medium", async () => {
      const result = await service.capture(ORG_A, {
        type: "semantic",
        title: "Test",
        content: "Test content",
        projectId: PROJ_1,
      });
      expect(result.confidence).toBe("medium");
    });

    it("should set default classification to internal", async () => {
      const result = await service.capture(ORG_A, {
        type: "semantic",
        title: "Test",
        content: "Test content",
        projectId: PROJ_1,
      });
      expect(result.classification).toBe("internal");
    });

    it("should normalize confidence to valid values", async () => {
      const r1 = await service.capture(ORG_A, { type: "semantic", title: "T", content: "C", projectId: PROJ_1, confidence: "verified" });
      expect(r1.confidence).toBe("verified");

      const r2 = await service.capture(ORG_A, { type: "semantic", title: "T", content: "C", projectId: PROJ_1, confidence: "invalid" });
      expect(r2.confidence).toBe("medium");
    });
  });

  describe("state machine", () => {
    it("should classify a captured memory", async () => {
      const mem = await service.capture(ORG_A, { type: "semantic", title: "T", content: "C", projectId: PROJ_1 });
      const result = await service.classify(mem.id, ORG_A);
      expect(result).toBeDefined();
      expect(result!.status).toBe("classified");
    });

    it("should return null for unknown memory", async () => {
      const result = await service.classify("unknown", ORG_A);
      expect(result).toBeNull();
    });

    it("should return null for invalid transition", async () => {
      const mem = await service.capture(ORG_A, { type: "semantic", title: "T", content: "C", projectId: PROJ_1 });
      const result = await service.approve(mem.id, ORG_A, USER_REVIEWER);
      expect(result).toBeNull();
    });

    it("should normalize content whitespace", async () => {
      const mem = await service.capture(ORG_A, { type: "semantic", title: "T", content: "   El   sistema   debe   aplicar   RLS.   ", projectId: PROJ_1 });
      const result = await service.normalize(mem.id, ORG_A);
      expect(result).toBeDefined();
      expect(result!.content).toBe("El   sistema   debe   aplicar   RLS.");
    });

    it("should approve a consolidated memory", async () => {
      const mem1 = await service.capture(ORG_A, { type: "semantic", title: "T1", content: "C1", projectId: PROJ_1 });
      const mem2 = await service.capture(ORG_A, { type: "semantic", title: "T2", content: "C2", projectId: PROJ_1 });
      const consolidated = await service.consolidate([mem1.id, mem2.id], ORG_A);
      expect(consolidated).toBeDefined();
      expect(consolidated!.status).toBe("consolidated");

      const approved = await service.approve(consolidated!.id, ORG_A, USER_REVIEWER);
      expect(approved).toBeDefined();
      expect(approved!.status).toBe("approved");
      expect(approved!.author).toBe(USER_REVIEWER);
    });

    it("should archive a memory", async () => {
      const mem = await service.capture(ORG_A, { type: "semantic", title: "T", content: "C", projectId: PROJ_1 });
      await service.archive(mem.id, ORG_A);
      const stored = await prisma.memory.findFirst({ where: { id: mem.id, organizationId: ORG_A } });
      expect(stored.status).toBe("archived");
    });
  });

  describe("retrieve", () => {
    it("should return paginated results filtered by org", async () => {
      await service.capture(ORG_A, { type: "semantic", title: "A1", content: "C1", projectId: PROJ_1 });
      await service.capture(ORG_A, { type: "semantic", title: "A2", content: "C2", projectId: PROJ_1 });
      await service.capture(ORG_B, { type: "semantic", title: "B1", content: "D1", projectId: PROJ_2 });

      const result = await service.retrieve(ORG_A);
      expect(result.total).toBe(2);
      expect(result.data.every((m: any) => m.organizationId === ORG_A)).toBe(true);
    });

    it("should filter by type", async () => {
      await service.capture(ORG_A, { type: "semantic", title: "S", content: "C", projectId: PROJ_1 });
      await service.capture(ORG_A, { type: "decision", title: "D", content: "C", projectId: PROJ_1 });

      const result = await service.retrieve(ORG_A, { type: "decision" });
      expect(result.total).toBeGreaterThanOrEqual(1);
      expect(result.data.some((m: any) => m.type === "decision")).toBe(true);
    });

    it("should search by text", async () => {
      await service.capture(ORG_A, { type: "semantic", title: "RLS Policy", content: "Row Level Security config", projectId: PROJ_1 });
      const result = await service.retrieve(ORG_A, { search: "security" });
      expect(result.total).toBeGreaterThanOrEqual(1);
    });

    it("should exclude expired/archived when onlyActive is true", async () => {
      const mem = await service.capture(ORG_A, { type: "semantic", title: "T", content: "C", projectId: PROJ_1 });
      await service.archive(mem.id, ORG_A);
      const result = await service.retrieve(ORG_A, { onlyActive: true });
      expect(result.data.every((m: any) => m.status !== "archived" && m.status !== "expired")).toBe(true);
    });
  });

  describe("version", () => {
    it("should increment version on content update", async () => {
      const mem = await service.capture(ORG_A, { type: "semantic", title: "T", content: "v1", projectId: PROJ_1 });
      const result = await service.version(mem.id, ORG_A, "v2 content");
      expect(result).toBeDefined();
      expect(result!.version).toBe(2);
      expect(result!.content).toBe("v2 content");
    });
  });

  describe("detectConflicts", () => {
    it("should detect duplicate titles as conflict", async () => {
      await service.capture(ORG_A, { type: "semantic", title: "Duplicate", content: "Content A", projectId: PROJ_1 });
      await service.capture(ORG_A, { type: "semantic", title: "Duplicate", content: "Content B", projectId: PROJ_1 });

      const conflicts = await service.detectConflicts(ORG_A);
      expect(conflicts.length).toBeGreaterThanOrEqual(1);
      expect(conflicts[0]!.conflictType).toBe("duplication");
    });
  });

  describe("exportMemories", () => {
    it("should export as JSON string", async () => {
      await service.capture(ORG_A, { type: "semantic", title: "T", content: "C", projectId: PROJ_1 });
      const json = await service.exportMemories(ORG_A);
      const parsed = JSON.parse(json);
      expect(Array.isArray(parsed)).toBe(true);
      expect(parsed.length).toBe(1);
    });

    it("should filter by status on export", async () => {
      const mem = await service.capture(ORG_A, { type: "semantic", title: "T", content: "C", projectId: PROJ_1 });
      await service.archive(mem.id, ORG_A);

      const json = await service.exportMemories(ORG_A, { status: "archived" });
      const parsed = JSON.parse(json);
      expect(parsed.every((m: any) => m.status === "archived")).toBe(true);
    });
  });

  describe("expire", () => {
    it("should expire memories past their expiration date", async () => {
      const past = new Date(Date.now() - 86400000);
      await service.capture(ORG_A, { type: "semantic", title: "T", content: "C", projectId: PROJ_1, expiresAt: past });

      const count = await service.expire(ORG_A);
      expect(count).toBeGreaterThanOrEqual(1);
    });
  });

  describe("delete", () => {
    it("should soft-delete by removing from store", async () => {
      const mem = await service.capture(ORG_A, { type: "semantic", title: "T", content: "C", projectId: PROJ_1 });
      await service.delete(mem.id, ORG_A);
      const stored = await prisma.memory.findFirst({ where: { id: mem.id, organizationId: ORG_A } });
      expect(stored).toBeNull();
    });
  });

  describe("isValidTransition", () => {
    it("should allow captured → classified", () => expect(isValidTransition("captured", "classified")).toBe(true));
    it("should allow consolidated → approved", () => expect(isValidTransition("consolidated", "approved")).toBe(true));
    it("should allow captured → archived", () => expect(isValidTransition("captured", "archived")).toBe(true));
    it("should reject captured → approved (skip)", () => expect(isValidTransition("captured", "approved")).toBe(false));
    it("should reject unknown status", () => expect(isValidTransition("captured", "unknown")).toBe(false));
    it("should reject expired → anything", () => expect(isValidTransition("expired", "classified")).toBe(false));
  });

  describe("cross-org isolation", () => {
    it("should not find memories from other orgs", async () => {
      await service.capture(ORG_A, { type: "semantic", title: "A", content: "C", projectId: PROJ_1 });
      await service.capture(ORG_B, { type: "semantic", title: "B", content: "C", projectId: PROJ_2 });

      const fromA = await service.retrieve(ORG_A);
      expect(fromA.total).toBe(1);
      expect(fromA.data[0]!.organizationId).toBe(ORG_A);
    });
  });
});
