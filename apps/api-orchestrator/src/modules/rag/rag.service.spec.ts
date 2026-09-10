import { Test, TestingModule } from "@nestjs/testing";
import { RAGService, chunkText } from "./rag.service";
import { PrismaService } from "../../common/database/prisma.service";
import { CryptoService } from "../../common/crypto.service";
import type { RAGQuery, PaginationParams, CorrelationId, OrgId, ProjectId } from "@inverai/contracts";
import { DataClassification } from "@inverai/contracts";

const ORG_A = "org-alpha-0001" as OrgId;
const PROJ_A = "proj-001" as ProjectId;
const DOC_ID = "doc-001";
const CID = "rag-test-cid" as CorrelationId;
const DEFAULT_PAGINATION: PaginationParams = { page: 1, pageSize: 20 };

function mockPrisma() {
  const docChunks: any[] = [];
  const docs: any[] = [{ id: DOC_ID, fileName: "test.md", organizationId: ORG_A }];

  return {
    document: {
      findMany: jest.fn(({ where, select }: any) => {
        let results = [...docs];
        if (where?.organizationId) results = results.filter((d: any) => d.organizationId === where.organizationId);
        if (where?.status?.not) results = results.filter((d: any) => d.status !== where.status.not);
        if (select) return results.map((d: any) => ({ id: d.id }));
        return results;
      }),
    },
    documentChunk: {
      create: jest.fn(({ data }: any) => {
        const record = { id: `chunk-${docChunks.length + 1}`, ...data, createdAt: new Date() };
        docChunks.push(record);
        return record;
      }),
      findMany: jest.fn(({ where, orderBy, skip, take }: any) => {
        let results = [...docChunks];
        const docIdFilter = where?.documentId;
        if (typeof docIdFilter === "string") results = results.filter((c: any) => c.documentId === docIdFilter);
        if (typeof docIdFilter === "object" && docIdFilter?.in) results = results.filter((c: any) => docIdFilter.in.includes(c.documentId));
        if (orderBy?.sequence === "asc") results.sort((a: any, b: any) => a.sequence - b.sequence);
        if (skip) results = results.slice(skip);
        if (take) results = results.slice(0, take);
        return results;
      }),
      count: jest.fn(({ where }: any) => {
        let results = [...docChunks];
        if (where?.documentId) results = results.filter((c: any) => c.documentId === where.documentId);
        return results.length;
      }),
      deleteMany: jest.fn(({ where }: any) => {
        let count = 0;
        const docIdFilter = where?.documentId;
        for (let i = docChunks.length - 1; i >= 0; i--) {
          let match = false;
          if (typeof docIdFilter === "string") match = docChunks[i].documentId === docIdFilter;
          if (typeof docIdFilter === "object" && docIdFilter?.in) match = docIdFilter.in.includes(docChunks[i].documentId);
          if (match) { docChunks.splice(i, 1); count++; }
        }
        return { count };
      }),
    },
    $queryRawUnsafe: jest.fn().mockRejectedValue(new Error("no vector")),
    $disconnect: jest.fn(),
  };
}

describe("RAGService (real)", () => {
  let service: RAGService;
  let prisma: ReturnType<typeof mockPrisma>;

  beforeEach(async () => {
    prisma = mockPrisma();
    const module: TestingModule = await Test.createTestingModule({
      providers: [RAGService, { provide: PrismaService, useValue: prisma }, CryptoService],
    }).compile();
    service = module.get(RAGService);
  });

  describe("ingestDocument", () => {
    it("should chunk and insert document chunks", async () => {
      const result = await service.ingestDocument(
        DOC_ID, "Test", "Hello world. This is a test document.", {},
        ORG_A, PROJ_A, DataClassification.Internal, undefined, undefined, CID,
      );
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.value).toBeGreaterThanOrEqual(1);
    });

    it("should delete old chunks before re-ingesting", async () => {
      await service.ingestDocument(DOC_ID, "T", "First content", {}, ORG_A, PROJ_A, DataClassification.Internal, undefined, undefined, CID);
      await service.ingestDocument(DOC_ID, "T", "Second content", {}, ORG_A, PROJ_A, DataClassification.Internal, undefined, undefined, CID);
      expect(prisma.documentChunk.deleteMany).toHaveBeenCalledTimes(2);
    });

    it("should handle empty content gracefully", async () => {
      const result = await service.ingestDocument(DOC_ID, "T", "", {}, ORG_A, PROJ_A, DataClassification.Internal, undefined, undefined, CID);
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.value).toBe(0);
    });
  });

  describe("query", () => {
    it("should fallback to simple query when vector search fails", async () => {
      await service.ingestDocument(DOC_ID, "T", "Testing RAG query capabilities", {}, ORG_A, PROJ_A, DataClassification.Internal, undefined, undefined, CID);

      const results = await service.query(
        { query: "test" } as RAGQuery, ORG_A, PROJ_A, DEFAULT_PAGINATION, CID,
      );
      expect(results.ok).toBe(true);
      if (results.ok) expect(Array.isArray(results.value.chunks)).toBe(true);
    });

    it("should return empty result for org with no docs", async () => {
      const results = await service.query(
        { query: "test" } as RAGQuery, "org-no-docs" as OrgId, PROJ_A, DEFAULT_PAGINATION, CID,
      );
      expect(results.ok).toBe(true);
      if (results.ok) expect(results.value.chunks).toEqual([]);
    });

    it("should respect maxChunks option", async () => {
      await service.ingestDocument(DOC_ID, "T",
        Array.from({ length: 20 }, (_, i) => `Paragraph ${i + 1}.`).join("\n\n"),
        {}, ORG_A, PROJ_A, DataClassification.Internal, undefined, undefined, CID,
      );

      const results = await service.query(
        { query: "paragraph", maxChunks: 3 } as RAGQuery, ORG_A, PROJ_A, DEFAULT_PAGINATION, CID,
      );
      expect(results.ok).toBe(true);
      if (results.ok) expect(results.value.chunks.length).toBeLessThanOrEqual(3);
    });
  });

  describe("getChunks", () => {
    it("should return paginated chunks for a document", async () => {
      await service.ingestDocument(DOC_ID, "T", "Chunk one.\n\nChunk two.\n\nChunk three.", {}, ORG_A, PROJ_A, DataClassification.Internal, undefined, undefined, CID);

      const result = await service.getChunks(DOC_ID, ORG_A, DEFAULT_PAGINATION, CID);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.items.length).toBeGreaterThanOrEqual(1);
        expect(result.value.total).toBeGreaterThanOrEqual(1);
      }
    });
  });

  describe("invalidateIndex", () => {
    it("should delete all chunks for a document", async () => {
      await service.ingestDocument(DOC_ID, "T", "Content to delete", {}, ORG_A, PROJ_A, DataClassification.Internal, undefined, undefined, CID);

      const result = await service.invalidateIndex(DOC_ID, ORG_A, CID);
      expect(result.ok).toBe(true);
    });
  });

  describe("rebuildIndex", () => {
    it("should return ok with no errors", async () => {
      const result = await service.rebuildIndex(ORG_A, PROJ_A, CID);
      expect(result.ok).toBe(true);
    });
  });
});

describe("chunkText (pure function)", () => {
  it("should return single chunk for short text", () => {
    const result = chunkText("Hello world");
    expect(result).toHaveLength(1);
    expect(result[0]!.content).toBe("Hello world");
  });

  it("should split long text into multiple chunks", () => {
    const text = Array.from({ length: 50 }, (_, i) => `Paragraph ${i + 1} content here.`).join("\n\n");
    const result = chunkText(text, 100);
    expect(result.length).toBeGreaterThan(1);
  });

  it("should track sequence and total", () => {
    const text = "A.\n\nB.\n\nC.";
    const result = chunkText(text, 5);
    expect(result.length).toBeGreaterThan(1);
    expect(result[0]!.totalChunks).toBe(result.length);
    expect(result[0]!.sequence).toBe(0);
  });

  it("should return single chunk for text equal to max size", () => {
    const text = "A".repeat(1000);
    const result = chunkText(text, 1000);
    expect(result).toHaveLength(1);
  });

  it("should handle very long paragraphs without line breaks", () => {
    const text = "A".repeat(2500);
    const result = chunkText(text, 1000);
    expect(result.length).toBeGreaterThan(1);
  });
});
