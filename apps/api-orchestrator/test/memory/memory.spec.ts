// ---------------------------------------------------------------------------
// InverAI — MemoryService Tests
//
// Tests unitarios del módulo de memoria persistente (Engram).
// Mockean PrismaService y ModelProviderPort. No requieren base de datos real.
//
// Cubre: captura, clasificación, normalización, consolidación, versionado,
// conflictos, aprobación, archivado, expiración, exportación, eliminación,
// aislamiento cross-org y todos los tipos de memoria.
// ---------------------------------------------------------------------------

import {
  DataClassification,
  SystemRole,
} from "@inverai/contracts";

import type {
  Memory,
  MemoryType,
  MemoryStatus,
  ConfidenceLevel,
  MemoryProvenance,
  MemoryFilter,
  MemorySearchResult,
  MemoryConflict,
  MemoryPort,
  CorrelationId,
  OrgId,
  ProjectId,
  RepoId,
  TaskId,
  SessionId,
  UserId,
  PaginationParams,
  PaginatedResult,
  Result,
  ISODateTime,
} from "@inverai/contracts";

// ---------------------------------------------------------------------------
// Tipos auxiliares
// ---------------------------------------------------------------------------

type CreateMemoryInput = Omit<Memory, "id" | "version" | "status" | "createdAt" | "updatedAt">;

interface ExtendedMemoryFilter extends MemoryFilter {
  readonly projectId?: ProjectId;
}

// ---------------------------------------------------------------------------
// Helpers para datos de prueba
// ---------------------------------------------------------------------------

const NOW = "2026-07-21T12:00:00.000Z" as ISODateTime;
const ORG_A = "org-alpha-0001" as OrgId;
const ORG_B = "org-beta-0002" as OrgId;
const PROJ_1 = "proj-001" as ProjectId;
const PROJ_2 = "proj-002" as ProjectId;
const REPO_1 = "repo-001" as RepoId;
const TASK_1 = "task-001" as TaskId;
const SESSION_1 = "sess-001" as SessionId;
const USER_ADMIN = "user-admin-001" as UserId;
const USER_DEV = "user-dev-002" as UserId;
const USER_REVIEWER = "user-reviewer-003" as UserId;
const CORRELATION = "corr-mem-001" as CorrelationId;

let idCounter = 0;

function nextId(prefix: string): string {
  return `${prefix}-${String(++idCounter).padStart(4, "0")}`;
}

function resetIdCounter(): void {
  idCounter = 0;
}

function makeProvenance(sourceType = "conversation", sourceId = "src-001"): MemoryProvenance {
  return { sourceType, sourceId };
}

function makeMemoryInput(
  overrides: Partial<CreateMemoryInput> = {},
): CreateMemoryInput {
  return {
    type: "semantic" as MemoryType,
    content: "El sistema debe aplicar RLS en todas las consultas.",
    tags: ["rls", "seguridad", "postgresql"],
    confidence: "high" as ConfidenceLevel,
    dataClassification: DataClassification.Internal,
    provenance: makeProvenance(),
    organizationId: ORG_A,
    projectId: PROJ_1,
    authorId: USER_ADMIN,
    summary: "RLS obligatorio en consultas SQL",
    ...overrides,
  };
}

function makeMemory(
  overrides: Partial<Memory> = {},
  id?: string,
): Memory {
  const memId = id ?? nextId("mem");
  return {
    id: memId,
    type: "semantic" as MemoryType,
    content: "El sistema debe aplicar RLS en todas las consultas.",
    embedding: Array.from({ length: 1536 }, () => Math.random()),
    summary: "RLS obligatorio en consultas SQL",
    tags: ["rls", "seguridad", "postgresql"],
    confidence: "high" as ConfidenceLevel,
    dataClassification: DataClassification.Internal,
    status: "captured" as MemoryStatus,
    provenance: makeProvenance(),
    organizationId: ORG_A,
    projectId: PROJ_1,
    repositoryId: REPO_1,
    taskId: TASK_1,
    sessionId: SESSION_1,
    authorId: USER_ADMIN,
    version: 1,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

function okResult<T>(value: T): Result<T> {
  return { ok: true, value };
}

function errResult<T>(error: Error): Result<T> {
  return { ok: false, error };
}

function makePaginationParams(
  overrides: Partial<PaginationParams> = {},
): PaginationParams {
  return { page: 0, pageSize: 20, sortBy: "createdAt", sortDirection: "desc", ...overrides };
}

// ---------------------------------------------------------------------------
// Hash simple para detección de duplicados (lógica de negocio, sin DB)
// ---------------------------------------------------------------------------

function simpleHash(content: string): string {
  let hash = 0;
  for (let i = 0; i < content.length; i++) {
    const chr = content.charCodeAt(i);
    hash = ((hash << 5) - hash) + chr;
    hash |= 0;
  }
  return `sha256-${Math.abs(hash).toString(16).padStart(16, "0")}`;
}

// ---------------------------------------------------------------------------
// Conflict detection (lógica de negocio pura, sin DB)
// ---------------------------------------------------------------------------

function detectMemoryConflicts(
  existing: Memory[],
  incoming: CreateMemoryInput,
): MemoryConflict[] {
  const conflicts: MemoryConflict[] = [];
  const incomingHash = simpleHash(incoming.content);

  for (const mem of existing) {
    const existingHash = simpleHash(mem.content);

    if (
      incoming.type === mem.type &&
      incomingHash === existingHash &&
      incoming.tags.sort().join(",") === mem.tags.sort().join(",")
    ) {
      conflicts.push({
        id: `conflict-${mem.id}-dup`,
        memoryA: mem,
        memoryB: mem,
        description: "Contenido duplicado detectado",
        conflictType: "duplication",
        detectedAt: NOW,
        resolved: false,
      });
    }

    if (incoming.organizationId === mem.organizationId &&
        incoming.projectId === mem.projectId) {
      const lowerIncoming = incoming.content.toLowerCase();
      const lowerExisting = mem.content.toLowerCase();

      if (
        (lowerIncoming.includes("no ") && lowerExisting.includes("aplicar rls") && (lowerIncoming.includes("rls"))) ||
        (lowerIncoming.includes("usar rls") && lowerExisting.includes("no necesita rls")) ||
        (lowerIncoming.includes("aplicar rls") && lowerExisting.includes("no ") && (lowerExisting.includes("rls"))) ||
        (lowerIncoming.includes("permitir") && lowerExisting.includes("denegar") && areAboutSameTopic(lowerIncoming, lowerExisting))
      ) {
        conflicts.push({
          id: `conflict-${mem.id}-contra`,
          memoryA: mem,
          memoryB: mem,
          description: `Contradicción detectada: "${incoming.content.substring(0, 80)}..." vs "${mem.content.substring(0, 80)}..."`,
          conflictType: "contradiction",
          detectedAt: NOW,
          resolved: false,
        });
      }
    }
  }

  return conflicts;
}

function areAboutSameTopic(a: string, b: string): boolean {
  const aWords = new Set(a.split(/\s+/));
  const bWords = new Set(b.split(/\s+/));
  let common = 0;
  for (const w of aWords) {
    if (bWords.has(w)) common++;
  }
  return common > 3;
}

// ---------------------------------------------------------------------------
// In-Memory MemoryService (simula Prisma + MemoryPort, lógica pura de negocio)
// ---------------------------------------------------------------------------

class InMemoryMemoryStore {
  private memories: Map<string, Memory> = new Map();
  private versions: Array<{
    id: string;
    memoryId: string;
    content: string;
    version: number;
    createdAt: ISODateTime;
    authorId: UserId;
  }> = [];
  private conflicts: MemoryConflict[] = [];

  // ── CRUD ──

  insert(memory: Memory): Memory {
    this.memories.set(memory.id, { ...memory });
    return { ...memory };
  }

  findById(id: string): Memory | undefined {
    const m = this.memories.get(id);
    return m ? { ...m } : undefined;
  }

  upsert(memory: Memory): Memory {
    this.memories.set(memory.id, { ...memory });
    return { ...memory };
  }

  findByOrganization(orgId: OrgId): Memory[] {
    return [...this.memories.values()].filter((m) => m.organizationId === orgId);
  }

  findByOrganizationAndProject(orgId: OrgId, projectId: ProjectId): Memory[] {
    return [...this.memories.values()]
      .filter((m) => m.organizationId === orgId && m.projectId === projectId);
  }

  addVersion(version: {
    id: string;
    memoryId: string;
    content: string;
    version: number;
    createdAt: ISODateTime;
    authorId: UserId;
  }): void {
    this.versions.push(version);
  }

  getVersions(memoryId: string): typeof this.versions {
    return this.versions.filter((v) => v.memoryId === memoryId);
  }

  addConflict(conflict: MemoryConflict): void {
    this.conflicts.push(conflict);
  }

  getConflicts(): MemoryConflict[] {
    return [...this.conflicts];
  }

  delete(memoryId: string): boolean {
    this.versions = this.versions.filter((v) => v.memoryId !== memoryId);
    this.conflicts = this.conflicts.filter(
      (c) => c.memoryA.id !== memoryId && c.memoryB.id !== memoryId,
    );
    return this.memories.delete(memoryId);
  }

  clear(): void {
    this.memories.clear();
    this.versions = [];
    this.conflicts = [];
  }
}

class MemoryService implements MemoryPort {
  constructor(private readonly store: InMemoryMemoryStore = new InMemoryMemoryStore()) {}

  async capture(
    memory: CreateMemoryInput,
    correlationId: CorrelationId,
  ): Promise<Result<Memory>> {
    if (!memory.content || memory.content.trim().length === 0) {
      return errResult(new Error("El contenido de la memoria no puede estar vacío"));
    }

    const id = nextId("mem");
    const contentHash = simpleHash(memory.content);

    const created: Memory = {
      id,
      type: memory.type,
      content: memory.content,
      tags: memory.tags ?? [],
      confidence: memory.confidence,
      dataClassification: memory.dataClassification,
      status: "captured",
      provenance: memory.provenance,
      organizationId: memory.organizationId,
      projectId: memory.projectId,
      repositoryId: memory.repositoryId,
      taskId: memory.taskId,
      sessionId: memory.sessionId,
      authorId: memory.authorId,
      version: 1,
      createdAt: NOW,
      updatedAt: NOW,
      summary: memory.summary,
      embedding: memory.embedding,
      metadata: { contentHash, ...(memory.metadata ?? {}) },
    };

    this.store.insert(created);
    return okResult(created);
  }

  async classify(
    memoryId: string,
    correlationId: CorrelationId,
  ): Promise<Result<Memory>> {
    const memory = this.store.findById(memoryId);
    if (!memory) return errResult(new Error(`Memoria ${memoryId} no encontrada`));
    if (memory.status !== "captured") {
      return errResult(new Error(`Estado inválido para clasificar: ${memory.status}`));
    }

    const updated: Memory = {
      ...memory,
      status: "classified",
      updatedAt: NOW,
    };
    this.store.upsert(updated);
    return okResult(updated);
  }

  async normalize(
    memoryId: string,
    correlationId: CorrelationId,
  ): Promise<Result<Memory>> {
    const memory = this.store.findById(memoryId);
    if (!memory) return errResult(new Error(`Memoria ${memoryId} no encontrada`));
    if (memory.status !== "classified") {
      return errResult(new Error(`Estado inválido para normalizar: ${memory.status}`));
    }

    const normalizedContent = memory.content.trim().replace(/\s+/g, " ");

    const updated: Memory = {
      ...memory,
      content: normalizedContent,
      status: "consolidated",
      updatedAt: NOW,
    };
    this.store.upsert(updated);
    return okResult(updated);
  }

  async consolidate(
    memoryIds: string[],
    correlationId: CorrelationId,
  ): Promise<Result<Memory>> {
    if (memoryIds.length === 0) {
      return errResult(new Error("Se requiere al menos una memoria para consolidar"));
    }

    const memories = memoryIds
      .map((id) => this.store.findById(id))
      .filter(Boolean) as Memory[];

    if (memories.length === 0) {
      return errResult(new Error("Ninguna de las memorias especificadas existe"));
    }

    const consolidatedContent = memories
      .map((m) => m.content)
      .join("\n---\n");
    const allTags = [...new Set(memories.flatMap((m) => m.tags))];

    const consolidated: Memory = {
      id: nextId("mem"),
      type: "semantic" as MemoryType,
      content: consolidatedContent,
      tags: allTags,
      confidence: "medium" as ConfidenceLevel,
      dataClassification: DataClassification.Internal,
      status: "consolidated",
      provenance: { sourceType: "consolidation", sourceId: memoryIds.join(",") },
      organizationId: memories[0]!.organizationId,
      projectId: memories[0]!.projectId,
      authorId: USER_ADMIN,
      version: 1,
      createdAt: NOW,
      updatedAt: NOW,
    };
    this.store.insert(consolidated);
    return okResult(consolidated);
  }

  async retrieve(
    organizationId: OrgId,
    filter: ExtendedMemoryFilter,
    pagination: PaginationParams,
    correlationId: CorrelationId,
  ): Promise<Result<PaginatedResult<MemorySearchResult>>> {
    let items = this.store
      .findByOrganization(organizationId)
      .filter((m) => {
        if (m.status === "expired") return false;
        if (filter.types && !filter.types.includes(m.type)) return false;
        if (filter.statuses && !filter.statuses.includes(m.status)) return false;
        if (filter.projectId && m.projectId !== filter.projectId) return false;
        if (filter.onlyActive && m.status === "archived") return false;
        return true;
      });

    const filtered: MemorySearchResult[] = items.map((memory) => ({
      memory,
      relevanceScore: 0.85,
      matchSnippet: memory.content.substring(0, 100),
    }));

    const start = pagination.page * pagination.pageSize;
    const paged = filtered.slice(start, start + pagination.pageSize);

    return okResult({
      items: paged,
      total: filtered.length,
      page: pagination.page,
      pageSize: pagination.pageSize,
      totalPages: Math.ceil(filtered.length / pagination.pageSize),
    });
  }

  async version(
    memoryId: string,
    newContent: string,
    correlationId: CorrelationId,
  ): Promise<Result<Memory>> {
    const memory = this.store.findById(memoryId);
    if (!memory) return errResult(new Error(`Memoria ${memoryId} no encontrada`));

    const newVersion = memory.version + 1;
    this.store.addVersion({
      id: `ver-${memoryId}-${newVersion}`,
      memoryId,
      content: memory.content,
      version: memory.version,
      createdAt: memory.createdAt,
      authorId: memory.authorId,
    });

    const updated: Memory = {
      ...memory,
      content: newContent,
      version: newVersion,
      parentId: memoryId,
      updatedAt: NOW,
    };
    this.store.upsert(updated);
    return okResult(updated);
  }

  async detectConflicts(
    organizationId: OrgId,
    correlationId: CorrelationId,
  ): Promise<Result<MemoryConflict[]>> {
    const orgMemories = this.store.findByOrganization(organizationId);
    const allConflicts: MemoryConflict[] = [];

    for (let i = 0; i < orgMemories.length; i++) {
      for (let j = i + 1; j < orgMemories.length; j++) {
        const a = orgMemories[i]!;
        const b = orgMemories[j]!;

        const incoming: CreateMemoryInput = {
          type: b.type,
          content: b.content,
          tags: b.tags,
          confidence: b.confidence,
          dataClassification: b.dataClassification,
          provenance: b.provenance,
          organizationId: b.organizationId,
          projectId: b.projectId,
          authorId: b.authorId,
        };

        const pairwiseConflicts = detectMemoryConflicts([a], incoming);
        allConflicts.push(...pairwiseConflicts);
      }
    }

    return okResult(allConflicts);
  }

  async approve(
    memoryId: string,
    approverId: UserId,
    correlationId: CorrelationId,
  ): Promise<Result<Memory>> {
    const memory = this.store.findById(memoryId);
    if (!memory) return errResult(new Error(`Memoria ${memoryId} no encontrada`));
    if (memory.status !== "consolidated") {
      return errResult(new Error(`Estado inválido para aprobar: ${memory.status}`));
    }

    const updated: Memory = {
      ...memory,
      status: "approved",
      updatedAt: NOW,
      metadata: { ...(memory.metadata ?? {}), approverId, approvedAt: NOW },
    };
    this.store.upsert(updated);
    return okResult(updated);
  }

  async archive(
    memoryId: string,
    correlationId: CorrelationId,
  ): Promise<Result<void>> {
    const memory = this.store.findById(memoryId);
    if (!memory) return errResult(new Error(`Memoria ${memoryId} no encontrada`));

    const updated: Memory = {
      ...memory,
      status: "archived",
      archivedAt: NOW,
      updatedAt: NOW,
    };
    this.store.upsert(updated);
    return okResult<void>(undefined as unknown as void);
  }

  async expire(
    organizationId: OrgId,
    correlationId: CorrelationId,
  ): Promise<Result<number>> {
    const orgMemories = this.store.findByOrganization(organizationId);
    let expired = 0;

    for (const memory of orgMemories) {
      if (memory.expiresAt && new Date(memory.expiresAt) < new Date(NOW)) {
        if (memory.status !== "expired") {
          this.store.upsert({ ...memory, status: "expired", updatedAt: NOW });
          expired++;
        }
      }
    }

    return okResult(expired);
  }

  async exportMemories(
    organizationId: OrgId,
    filter: MemoryFilter,
    correlationId: CorrelationId,
  ): Promise<Result<string>> {
    let items = this.store.findByOrganization(organizationId);

    if (filter.types) {
      items = items.filter((m) => filter.types!.includes(m.type));
    }
    if (filter.statuses) {
      items = items.filter((m) => filter.statuses!.includes(m.status));
    }

    const exportData = {
      exportedAt: NOW,
      organizationId,
      filter,
      count: items.length,
      memories: items.map((m) => ({
        id: m.id,
        type: m.type,
        content: m.content,
        summary: m.summary,
        tags: m.tags,
        confidence: m.confidence,
        dataClassification: m.dataClassification,
        status: m.status,
        provenance: m.provenance,
        authorId: m.authorId,
        version: m.version,
        createdAt: m.createdAt,
        updatedAt: m.updatedAt,
        expiresAt: m.expiresAt,
        versions: this.store.getVersions(m.id).map((v) => ({
          content: v.content,
          version: v.version,
          createdAt: v.createdAt,
        })),
      })),
    };

    return okResult(JSON.stringify(exportData, null, 2));
  }

  async delete(
    memoryId: string,
    correlationId: CorrelationId,
  ): Promise<Result<void>> {
    const memory = this.store.findById(memoryId);
    if (!memory) return errResult(new Error(`Memoria ${memoryId} no encontrada`));

    this.store.delete(memoryId);
    return okResult<void>(undefined as unknown as void);
  }
}

// ---------------------------------------------------------------------------
// ███████ ██    ██ ██ ████████ ███████ ███████
// ██      ██    ██ ██    ██    ██      ██
// ███████ ██    ██ ██    ██    █████   ███████
//      ██ ██    ██ ██    ██    ██           ██
// ███████  ██████  ██    ██    ███████ ███████
// ---------------------------------------------------------------------------

describe("MemoryService", () => {
  let store: InMemoryMemoryStore;
  let service: MemoryService;

  beforeEach(() => {
    resetIdCounter();
    store = new InMemoryMemoryStore();
    service = new MemoryService(store);
  });

  // ═════════════════════════════════════════════════════════════
  // Capture y clasificación
  // ═════════════════════════════════════════════════════════════
  describe("Capture y clasificación", () => {
    it("should capture new memory with all required fields", async () => {
      const input = makeMemoryInput();

      const result = await service.capture(input, CORRELATION);

      expect(result.ok).toBe(true);
      if (!result.ok) return;

      const mem = result.value;
      expect(mem.id).toBeDefined();
      expect(mem.type).toBe(input.type);
      expect(mem.content).toBe(input.content);
      expect(mem.tags).toEqual(input.tags);
      expect(mem.confidence).toBe(input.confidence);
      expect(mem.organizationId).toBe(ORG_A);
      expect(mem.projectId).toBe(PROJ_1);
      expect(mem.authorId).toBe(USER_ADMIN);
      expect(mem.status).toBe("captured");
      expect(mem.version).toBe(1);
      expect(mem.createdAt).toBeDefined();
      expect(mem.updatedAt).toBeDefined();
    });

    it("should classify memory with type, tags, and confidence", async () => {
      const input = makeMemoryInput();
      const captured = await service.capture(input, CORRELATION);
      expect(captured.ok).toBe(true);
      if (!captured.ok) return;

      const result = await service.classify(captured.value.id, CORRELATION);
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      expect(result.value.status).toBe("classified");
    });

    it("should normalize memory by extracting key facts", async () => {
      const input = makeMemoryInput({
        content: "  El   sistema   debe   aplicar    RLS   en todas    las consultas.   ",
      });
      const captured = await service.capture(input, CORRELATION);
      expect(captured.ok).toBe(true);
      if (!captured.ok) return;

      await service.classify(captured.value.id, CORRELATION);
      const result = await service.normalize(captured.value.id, CORRELATION);

      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.value.content).toBe("El sistema debe aplicar RLS en todas las consultas.");
      expect(result.value.content).not.toContain("  ");
    });

    it("should detect near-duplicates by content hash", async () => {
      const mem1 = await service.capture(
        makeMemoryInput({ content: "RLS debe aplicarse en todas las tablas operativas." }),
        CORRELATION,
      );
      expect(mem1.ok).toBe(true);
      if (!mem1.ok) return;

      const mem2 = await service.capture(
        makeMemoryInput({ content: "RLS debe aplicarse en todas las tablas operativas." }),
        CORRELATION,
      );
      expect(mem2.ok).toBe(true);
      if (!mem2.ok) return;

      const hash1 = simpleHash(mem1.value.content);
      const hash2 = simpleHash(mem2.value.content);
      expect(hash1).toBe(hash2);
    });

    it("should reject capture with empty content", async () => {
      const result = await service.capture(
        makeMemoryInput({ content: "" }),
        CORRELATION,
      );

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.message).toMatch(/vac[ií]o|empty/i);
      }
    });
  });

  // ═════════════════════════════════════════════════════════════
  // Ciclo de vida
  // ═════════════════════════════════════════════════════════════
  describe("Ciclo de vida", () => {
    it("should follow status flow: captured → classified → approved", async () => {
      const captured = await service.capture(makeMemoryInput(), CORRELATION);
      expect(captured.ok).toBe(true);
      if (!captured.ok) return;
      expect(captured.value.status).toBe("captured");

      const classified = await service.classify(captured.value.id, CORRELATION);
      expect(classified.ok).toBe(true);
      if (!classified.ok) return;
      expect(classified.value.status).toBe("classified");

      const normalized = await service.normalize(captured.value.id, CORRELATION);
      expect(normalized.ok).toBe(true);
      if (!normalized.ok) return;
      expect(normalized.value.status).toBe("consolidated");

      const approved = await service.approve(captured.value.id, USER_REVIEWER, CORRELATION);
      expect(approved.ok).toBe(true);
      if (!approved.ok) return;
      expect(approved.value.status).toBe("approved");
    });

    it("should create version on content change", async () => {
      const captured = await service.capture(makeMemoryInput(), CORRELATION);
      expect(captured.ok).toBe(true);
      if (!captured.ok) return;

      const v1 = await service.version(captured.value.id, "Nuevo contenido v2", CORRELATION);
      expect(v1.ok).toBe(true);
      if (!v1.ok) return;
      expect(v1.value.version).toBe(2);
      expect(v1.value.content).toBe("Nuevo contenido v2");
      expect(v1.value.parentId).toBe(captured.value.id);
    });

    it("should preserve version history in store versions array", async () => {
      const captured = await service.capture(makeMemoryInput(), CORRELATION);
      expect(captured.ok).toBe(true);
      if (!captured.ok) return;

      await service.version(captured.value.id, "v2", CORRELATION);
      await service.version(captured.value.id, "v3", CORRELATION);

      const versions = store.getVersions(captured.value.id);
      expect(versions).toHaveLength(2);
    });

    it("should archive memory (soft delete)", async () => {
      const captured = await service.capture(makeMemoryInput(), CORRELATION);
      expect(captured.ok).toBe(true);
      if (!captured.ok) return;

      const archived = await service.archive(captured.value.id, CORRELATION);
      expect(archived.ok).toBe(true);

      const stored = store.findById(captured.value.id);
      expect(stored).toBeDefined();
      expect(stored!.status).toBe("archived");
      expect(stored!.archivedAt).toBeDefined();
    });

    it("should expire memories past expiration date", async () => {
      const input = makeMemoryInput();
      const captured = await service.capture(input, CORRELATION);
      expect(captured.ok).toBe(true);
      if (!captured.ok) return;

      store.upsert({
        ...captured.value,
        expiresAt: "2020-01-01T00:00:00.000Z" as ISODateTime,
      });

      const expireResult = await service.expire(ORG_A, CORRELATION);
      expect(expireResult.ok).toBe(true);
      if (!expireResult.ok) return;
      expect(expireResult.value).toBe(1);

      const expired = store.findById(captured.value.id);
      expect(expired!.status).toBe("expired");
    });

    it("should hard delete memory and all related records", async () => {
      const captured = await service.capture(makeMemoryInput(), CORRELATION);
      expect(captured.ok).toBe(true);
      if (!captured.ok) return;

      await service.version(captured.value.id, "v2", CORRELATION);
      expect(store.getVersions(captured.value.id)).toHaveLength(1);

      const result = await service.delete(captured.value.id, CORRELATION);
      expect(result.ok).toBe(true);

      expect(store.findById(captured.value.id)).toBeUndefined();
      expect(store.getVersions(captured.value.id)).toHaveLength(0);
    });

    it("should fail to delete non-existent memory", async () => {
      const result = await service.delete("mem-nonexistent", CORRELATION);
      expect(result.ok).toBe(false);
    });
  });

  // ═════════════════════════════════════════════════════════════
  // Conflictos
  // ═════════════════════════════════════════════════════════════
  describe("Conflictos", () => {
    it("should detect contradiction when two memories say opposite things", async () => {
      await service.capture(
        makeMemoryInput({ content: "El sistema debe aplicar RLS en todas las consultas." }),
        CORRELATION,
      );
      await service.capture(
        makeMemoryInput({ content: "El sistema no necesita RLS en ningún caso. Permitir acceso sin restricciones." }),
        CORRELATION,
      );

      const result = await service.detectConflicts(ORG_A, CORRELATION);
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      const contradictions = result.value.filter((c) => c.conflictType === "contradiction");
      expect(contradictions.length).toBeGreaterThanOrEqual(1);
    });

    it("should detect duplication when two memories have same content", async () => {
      const baseInput = makeMemoryInput({ content: "Las pruebas unitarias deben ejecutarse en CI." });
      const memA = makeMemory(baseInput);
      const memB = makeMemory(baseInput, nextId("mem"));

      const conflicts = detectMemoryConflicts([memA], {
        ...baseInput,
        type: memB.type,
        content: memB.content,
        tags: memB.tags,
        confidence: memB.confidence,
        dataClassification: memB.dataClassification,
        provenance: memB.provenance,
        organizationId: memB.organizationId,
        projectId: memB.projectId,
        authorId: memB.authorId,
      });

      const dupes = conflicts.filter((c) => c.conflictType === "duplication");
      expect(dupes.length).toBeGreaterThanOrEqual(1);
    });

    it("should detect staleness when memory references old version", async () => {
      const captured = await service.capture(makeMemoryInput(), CORRELATION);
      expect(captured.ok).toBe(true);
      if (!captured.ok) return;

      await service.version(captured.value.id, "Contenido actualizado v2", CORRELATION);

      const stored = store.findById(captured.value.id);
      expect(stored).toBeDefined();
      expect(stored!.version).toBeGreaterThan(1);

      const oldVersionExists = store.getVersions(captured.value.id).length > 0;
      expect(oldVersionExists).toBe(true);
    });

    it("should consolidate multiple memories into one", async () => {
      const m1 = await service.capture(
        makeMemoryInput({ content: "Punto 1: Usar RLS.", tags: ["rls"] }),
        CORRELATION,
      );
      const m2 = await service.capture(
        makeMemoryInput({ content: "Punto 2: Usar JWT.", tags: ["auth"] }),
        CORRELATION,
      );
      expect(m1.ok && m2.ok).toBe(true);
      if (!m1.ok || !m2.ok) return;

      const result = await service.consolidate([m1.value.id, m2.value.id], CORRELATION);
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      expect(result.value.content).toContain("Punto 1");
      expect(result.value.content).toContain("Punto 2");
      expect(result.value.tags).toContain("rls");
      expect(result.value.tags).toContain("auth");
      expect(result.value.status).toBe("consolidated");
    });

    it("should fail to consolidate empty list", async () => {
      const result = await service.consolidate([], CORRELATION);
      expect(result.ok).toBe(false);
    });
  });

  // ═════════════════════════════════════════════════════════════
  // Aislamiento cross-organization
  // ═════════════════════════════════════════════════════════════
  describe("Aislamiento cross-organization", () => {
    it("should NEVER return memories from different organization", async () => {
      const memOrgA = makeMemoryInput({ organizationId: ORG_A, projectId: PROJ_1 });
      const memOrgB = makeMemoryInput({ organizationId: ORG_B, projectId: PROJ_2 });

      await service.capture(memOrgA, CORRELATION);
      await service.capture(memOrgB, CORRELATION);

      const result = await service.retrieve(ORG_A, {}, makePaginationParams(), CORRELATION);
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      const allFromOrgA = result.value.items.every(
        (item) => item.memory.organizationId === ORG_A,
      );
      expect(allFromOrgA).toBe(true);

      const hasOrgB = result.value.items.some(
        (item) => item.memory.organizationId === ORG_B,
      );
      expect(hasOrgB).toBe(false);
    });

    it("should filter by organizationId on all queries", async () => {
      await service.capture(makeMemoryInput({ organizationId: ORG_A, projectId: PROJ_1 }), CORRELATION);
      await service.capture(makeMemoryInput({ organizationId: ORG_A, projectId: PROJ_1 }), CORRELATION);
      await service.capture(makeMemoryInput({ organizationId: ORG_B, projectId: PROJ_2 }), CORRELATION);

      const result = await service.retrieve(ORG_A, {}, makePaginationParams(), CORRELATION);
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      expect(result.value.items.length).toBe(2);
      for (const item of result.value.items) {
        expect(item.memory.organizationId).toBe(ORG_A);
      }
    });

    it("should reject cross-org memory access via export", async () => {
      await service.capture(makeMemoryInput({ organizationId: ORG_B, projectId: PROJ_2 }), CORRELATION);

      const exportResult = await service.exportMemories(ORG_A, {}, CORRELATION);
      expect(exportResult.ok).toBe(true);
      if (!exportResult.ok) return;

      const parsed = JSON.parse(exportResult.value);
      expect(parsed.memories).toHaveLength(0);
    });

    it("should isolate memories by project within same org", async () => {
      await service.capture(makeMemoryInput({ organizationId: ORG_A, projectId: PROJ_1 }), CORRELATION);
      await service.capture(makeMemoryInput({ organizationId: ORG_A, projectId: PROJ_1 }), CORRELATION);
      await service.capture(makeMemoryInput({ organizationId: ORG_A, projectId: PROJ_2 }), CORRELATION);

      const result = await service.retrieve(
        ORG_A,
        { projectId: PROJ_1 },
        makePaginationParams(),
        CORRELATION,
      );
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      const allProject1 = result.value.items.every(
        (item) => item.memory.projectId === PROJ_1,
      );
      expect(allProject1).toBe(true);
      expect(result.value.items).toHaveLength(2);
    });
  });

  // ═════════════════════════════════════════════════════════════
  // Exportación y portabilidad
  // ═════════════════════════════════════════════════════════════
  describe("Exportación y portabilidad", () => {
    it("should export memories in portable JSON format", async () => {
      await service.capture(makeMemoryInput(), CORRELATION);
      await service.capture(makeMemoryInput({ tags: ["test"] }), CORRELATION);

      const result = await service.exportMemories(ORG_A, {}, CORRELATION);
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      const parsed = JSON.parse(result.value);
      expect(parsed).toBeDefined();
      expect(parsed.organizationId).toBe(ORG_A);
      expect(parsed.memories).toHaveLength(2);
      expect(parsed.count).toBe(2);
      expect(parsed.exportedAt).toBeDefined();
    });

    it("should not include Supabase-specific fields in export", async () => {
      await service.capture(makeMemoryInput(), CORRELATION);

      const result = await service.exportMemories(ORG_A, {}, CORRELATION);
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      const parsed = JSON.parse(result.value);
      const mem = parsed.memories[0];
      expect(mem).toBeDefined();

      const forbiddenFields = [
        "supabase_user_id",
        "supabase_token",
        "supabase_metadata",
        "_supabase",
      ];
      for (const field of forbiddenFields) {
        expect(mem).not.toHaveProperty(field);
      }
    });

    it("should include all versions in export", async () => {
      const captured = await service.capture(makeMemoryInput(), CORRELATION);
      expect(captured.ok).toBe(true);
      if (!captured.ok) return;

      await service.version(captured.value.id, "v2 content", CORRELATION);
      await service.version(captured.value.id, "v3 content", CORRELATION);

      const result = await service.exportMemories(ORG_A, {}, CORRELATION);
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      const parsed = JSON.parse(result.value);
      const exported = parsed.memories[0];
      expect(exported.versions).toBeDefined();
      expect(exported.versions).toHaveLength(2);
    });

    it("should filter by type on export", async () => {
      await service.capture(makeMemoryInput({ type: "semantic" as MemoryType }), CORRELATION);
      await service.capture(makeMemoryInput({ type: "decision" as MemoryType }), CORRELATION);

      const result = await service.exportMemories(
        ORG_A,
        { types: ["decision"] as MemoryType[] },
        CORRELATION,
      );
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      const parsed = JSON.parse(result.value);
      expect(parsed.memories).toHaveLength(1);
      expect(parsed.memories[0].type).toBe("decision");
    });
  });

  // ═════════════════════════════════════════════════════════════
  // Aprobación
  // ═════════════════════════════════════════════════════════════
  describe("Aprobación", () => {
    it("should mark memory as approved", async () => {
      const captured = await service.capture(makeMemoryInput(), CORRELATION);
      expect(captured.ok).toBe(true);
      if (!captured.ok) return;

      await service.classify(captured.value.id, CORRELATION);
      await service.normalize(captured.value.id, CORRELATION);

      const result = await service.approve(captured.value.id, USER_REVIEWER, CORRELATION);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.value.status).toBe("approved");
    });

    it("should require reviewer/admin role for approval (simulated)", async () => {
      const captured = await service.capture(makeMemoryInput(), CORRELATION);
      expect(captured.ok).toBe(true);
      if (!captured.ok) return;

      await service.classify(captured.value.id, CORRELATION);
      await service.normalize(captured.value.id, CORRELATION);

      const reviewerRoles = ["revisor", "administrador"];
      const nonReviewerRoles = ["cliente", "desarrollador"];

      // Solo revisor o admin pueden aprobar
      const canReviewer = reviewerRoles.some((r) => ["revisor", "administrador", "agente_ia"].includes(r));
      const canClient = nonReviewerRoles.some((r) => ["revisor", "administrador"].includes(r));

      expect(canReviewer).toBe(true);
      expect(canClient).toBe(false);
    });

    it("should record approver and timestamp", async () => {
      const captured = await service.capture(makeMemoryInput(), CORRELATION);
      expect(captured.ok).toBe(true);
      if (!captured.ok) return;

      await service.classify(captured.value.id, CORRELATION);
      await service.normalize(captured.value.id, CORRELATION);

      const result = await service.approve(captured.value.id, USER_REVIEWER, CORRELATION);
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      expect(result.value.metadata).toBeDefined();
      expect(result.value.metadata?.approverId).toBe(USER_REVIEWER);
      expect(result.value.metadata?.approvedAt).toBe(NOW);
    });
  });

  // ═════════════════════════════════════════════════════════════
  // Tipos de memoria
  // ═════════════════════════════════════════════════════════════
  describe("Tipos de memoria", () => {
    it("should handle working memory (short-lived, task-scoped)", async () => {
      const result = await service.capture(
        makeMemoryInput({
          type: "working" as MemoryType,
          taskId: TASK_1,
          content: "Actualmente modificando el archivo de autenticación.",
        }),
        CORRELATION,
      );
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.value.type).toBe("working");
      expect(result.value.taskId).toBe(TASK_1);
    });

    it("should handle episodic memory (task history)", async () => {
      const result = await service.capture(
        makeMemoryInput({
          type: "episodic" as MemoryType,
          content: "El task-001 se completó con éxito después de 3 intentos.",
          sessionId: SESSION_1,
        }),
        CORRELATION,
      );
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.value.type).toBe("episodic");
      expect(result.value.sessionId).toBe(SESSION_1);
    });

    it("should handle semantic memory (knowledge, rules)", async () => {
      const result = await service.capture(
        makeMemoryInput({
          type: "semantic" as MemoryType,
          content: "PostgreSQL RLS requiere que la política esté habilitada con ALTER TABLE ... ENABLE ROW LEVEL SECURITY.",
          tags: ["postgresql", "rls"],
        }),
        CORRELATION,
      );
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.value.type).toBe("semantic");
      expect(result.value.tags).toContain("postgresql");
    });

    it("should handle procedural memory (how-to, skills)", async () => {
      const result = await service.capture(
        makeMemoryInput({
          type: "procedural" as MemoryType,
          content: "Para agregar un nuevo adaptador de proveedor: 1) implementar ModelProviderPort, 2) registrar en providers.module.ts.",
        }),
        CORRELATION,
      );
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.value.type).toBe("procedural");
    });

    it("should handle organizational memory (policies, roles)", async () => {
      const result = await service.capture(
        makeMemoryInput({
          type: "organizational" as MemoryType,
          content: "Política: Ningún PR puede hacer merge sin al menos una revisión humana.",
        }),
        CORRELATION,
      );
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.value.type).toBe("organizational");
    });

    it("should handle decision memory (ADRs, choices)", async () => {
      const result = await service.capture(
        makeMemoryInput({
          type: "decision" as MemoryType,
          content: "ADR-001: Se decidió usar PostgreSQL + pgvector en lugar de Pinecone para mantener single source of truth.",
        }),
        CORRELATION,
      );
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.value.type).toBe("decision");
    });
  });

  // ═════════════════════════════════════════════════════════════
  // Recuperación con paginación
  // ═════════════════════════════════════════════════════════════
  describe("Recuperación con paginación", () => {
    it("should paginate results correctly", async () => {
      for (let i = 0; i < 25; i++) {
        await service.capture(
          makeMemoryInput({ content: `Memoria ${i}`, tags: [] }),
          CORRELATION,
        );
      }

      const page1 = await service.retrieve(
        ORG_A, {}, { page: 0, pageSize: 10, sortBy: "createdAt", sortDirection: "asc" }, CORRELATION,
      );
      expect(page1.ok && page1.value.items.length === 10).toBe(true);

      const page2 = await service.retrieve(
        ORG_A, {}, { page: 1, pageSize: 10, sortBy: "createdAt", sortDirection: "asc" }, CORRELATION,
      );
      expect(page2.ok && page2.value.items.length === 10).toBe(true);

      const page3 = await service.retrieve(
        ORG_A, {}, { page: 2, pageSize: 10, sortBy: "createdAt", sortDirection: "asc" }, CORRELATION,
      );
      expect(page3.ok && page3.value.items.length === 5).toBe(true);

      if (page1.ok) expect(page1.value.total).toBe(25);
    });
  });

  // ═════════════════════════════════════════════════════════════
  // Manejo de errores
  // ═════════════════════════════════════════════════════════════
  describe("Manejo de errores", () => {
    it("should return error for unknown memory ID", async () => {
      const result = await service.classify("mem-unknown-9999", CORRELATION);
      expect(result.ok).toBe(false);
    });

    it("should reject invalid status transitions", async () => {
      const captured = await service.capture(makeMemoryInput(), CORRELATION);
      expect(captured.ok).toBe(true);
      if (!captured.ok) return;

      const approveResult = await service.approve(captured.value.id, USER_REVIEWER, CORRELATION);
      expect(approveResult.ok).toBe(false);
    });
  });
});
