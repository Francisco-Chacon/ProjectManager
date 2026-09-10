import { Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../../common/database/prisma.service";
import { OpenRouterAdapter, OpenAIDirectAdapter } from "@inverai/provider-adapters";
import { CryptoService } from "../../common/crypto.service";
import { ModelProviderRegistry } from "../provider-access/model-provider.registry";
import type {
  RAGPort,
  RAGQuery,
  RAGResult,
  RAGCitation,
  DocumentChunk,
  PaginationParams,
  PaginatedResult,
  Result,
  CorrelationId,
  OrgId,
  ProjectId,
  DataClassification,
  RepoId,
  ISODateTime,
} from "@inverai/contracts";
import { AppError } from "@inverai/contracts";

interface ChunkInput {
  content: string;
  sequence: number;
  totalChunks: number;
}

function splitBySize(text: string, maxSize: number): string[] {
  const parts: string[] = [];
  for (let i = 0; i < text.length; i += maxSize) {
    parts.push(text.slice(i, i + maxSize));
  }
  return parts;
}

function chunkText(text: string, maxChunkSize = 1000): ChunkInput[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  if (trimmed.length <= maxChunkSize) {
    return [{ content: trimmed, sequence: 0, totalChunks: 1 }];
  }

  const chunks: ChunkInput[] = [];
  const paragraphs = trimmed.split(/\n\n+/);
  let current = "";
  let seq = 0;

  for (const p of paragraphs) {
    const candidate = current ? current + "\n\n" + p : p;
    if (candidate.length > maxChunkSize && current.length > 0) {
      chunks.push({ content: current.trim(), sequence: seq, totalChunks: 0 });
      seq++;
      current = p;
    } else {
      current = candidate;
    }
  }

  if (current.trim()) {
    if (current.length > maxChunkSize) {
      const subParts = splitBySize(current, maxChunkSize);
      for (const part of subParts) {
        chunks.push({ content: part.trim(), sequence: seq, totalChunks: 0 });
        seq++;
      }
    } else {
      chunks.push({ content: current.trim(), sequence: seq, totalChunks: 0 });
    }
  }

  const total = chunks.length;
  return chunks.map((c) => ({ ...c, totalChunks: total }));
}

function formatVector(embedding: number[]): string {
  return `[${embedding.join(",")}]`;
}

const EMBEDDING_BATCH_SIZE = 100;

@Injectable()
export class RAGService implements RAGPort {
  private readonly logger = new Logger(RAGService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly modelProviderRegistry: ModelProviderRegistry,
  ) {}

  private isoNow(): ISODateTime {
    return new Date().toISOString() as ISODateTime;
  }

  private async resolveEmbeddingAdapter(
    orgId: OrgId,
  ): Promise<{ adapter: OpenRouterAdapter | OpenAIDirectAdapter; model: string } | null> {
    const model = process.env["AI_EMBEDDING_MODEL"]?.trim();
    if (!model) {
      this.logger.warn("AI_EMBEDDING_MODEL no configurado — RAG sin búsqueda vectorial");
      return null;
    }

    const providerRec = await this.prisma.provider.findFirst({
      where: { organizationId: orgId, status: "active" },
      orderBy: { createdAt: "asc" },
    });

    if (!providerRec?.apiKeyEncrypted) {
      this.logger.warn("Sin proveedor activo con API key — RAG sin búsqueda vectorial");
      return null;
    }

    const apiKey = this.crypto.decrypt(providerRec.apiKeyEncrypted);
    const baseUrl = providerRec.baseUrl ?? undefined;
    const provider = providerRec.name.trim().toLowerCase();
    const factory = this.modelProviderRegistry.resolve(provider);
    if (!factory) {
      this.logger.warn(`Proveedor de embeddings "${provider}" no soportado — RAG sin búsqueda vectorial`);
      return null;
    }
    return { adapter: factory.makeAdapter({ apiKey, baseUrl }) as OpenRouterAdapter | OpenAIDirectAdapter, model };
  }

  private async generateEmbeddings(texts: string[], orgId: OrgId): Promise<number[][] | null> {
    if (texts.length === 0) return null;
    const resolved = await this.resolveEmbeddingAdapter(orgId);
    if (!resolved) return null;
    const { adapter, model } = resolved;

    const allEmbeddings: number[][] = [];
    for (let i = 0; i < texts.length; i += EMBEDDING_BATCH_SIZE) {
      const batch = texts.slice(i, i + EMBEDDING_BATCH_SIZE);
      try {
        const cid = `rag-embed-${Date.now()}-${Math.random().toString(36).slice(2, 9)}` as unknown as CorrelationId;
        const result = await adapter.generateEmbedding(
          batch,
          { model },
          cid,
        );
        if (!result.ok) {
          this.logger.warn(`Embedding batch failed: ${result.error.message}`);
          return null;
        }
        allEmbeddings.push(...result.value.embeddings);
      } catch (error) {
        this.logger.warn(`Embedding error: ${error instanceof Error ? error.message : String(error)}`);
        return null;
      }
    }
    return allEmbeddings;
  }

  private toDocumentChunk(row: Record<string, unknown>, embedding?: number[]): DocumentChunk {
    return {
      id: row.id as string,
      documentId: row.documentId as string,
      documentTitle: (row.metadata as Record<string, unknown>)?.documentTitle as string ?? "",
      content: row.content as string,
      embedding: embedding ?? [],
      chunkIndex: Number(row.sequence ?? 0),
      totalChunks: Number((row.metadata as Record<string, unknown>)?.totalChunks ?? 1),
      metadata: (row.metadata as Record<string, unknown>) ?? {},
      dataClassification: (row.metadata as Record<string, unknown>)?.dataClassification as DataClassification ?? "internal" as DataClassification,
      organizationId: (row.metadata as Record<string, unknown>)?.organizationId as OrgId ?? "" as OrgId,
      projectId: (row.metadata as Record<string, unknown>)?.projectId as ProjectId ?? "" as ProjectId,
      repositoryId: (row.metadata as Record<string, unknown>)?.repositoryId as RepoId | undefined,
      commitOrVersion: (row.metadata as Record<string, unknown>)?.commitOrVersion as string | undefined,
      indexedAt: row.createdAt instanceof Date ? (row.createdAt.toISOString() as ISODateTime) : this.isoNow(),
    };
  }

  async ingestDocument(
    documentId: string,
    documentTitle: string,
    content: string,
    metadata: Record<string, unknown>,
    organizationId: OrgId,
    projectId: ProjectId,
    dataClassification: DataClassification,
    repositoryId: RepoId | undefined,
    commitOrVersion: string | undefined,
    correlationId: CorrelationId,
  ): Promise<Result<number>> {
    try {
      const chunks = chunkText(content);

      await this.prisma.documentChunk.deleteMany({
        where: { documentId },
      });

      const texts = chunks.map((c) => c.content);
      const embeddings = await this.generateEmbeddings(texts, organizationId);

      let inserted = 0;
      for (let i = 0; i < chunks.length; i++) {
        const chunk = chunks[i]!;
        const rowMetadata: Record<string, unknown> = {
          ...metadata,
          documentTitle,
          totalChunks: chunk.totalChunks,
          dataClassification,
          organizationId,
          projectId,
          ...(repositoryId ? { repositoryId } : {}),
          ...(commitOrVersion ? { commitOrVersion } : {}),
        };

        const data: Record<string, unknown> = {
          documentId,
          content: chunk.content,
          sequence: chunk.sequence,
          metadata: rowMetadata,
        };

        if (embeddings && embeddings[i]) {
          data.embedding = formatVector(embeddings[i]!);
        }

        await this.prisma.documentChunk.create({ data: data as any });
        inserted++;
      }

      return { ok: true, value: inserted };
    } catch (error) {
      return {
        ok: false,
        error: new AppError("RAG_INGEST_ERROR", `Failed to ingest document: ${(error as Error).message}`),
      };
    }
  }

  async query(
    query: RAGQuery,
    organizationId: OrgId,
    projectId: ProjectId,
    pagination: PaginationParams,
    correlationId: CorrelationId,
  ): Promise<Result<RAGResult>> {
    const startTime = performance.now();
    const limit = query.maxChunks ?? pagination.pageSize ?? 10;
    const useHybrid = (query.hybridWeight ?? 0.5) < 1;
    const searchTerms = query.query.toLowerCase().split(/\s+/).filter((t) => t.length > 2).join(" & ");

    try {
      const docWhere: Record<string, unknown> = { organizationId };
      if (projectId) {
        docWhere.projectId = projectId;
      }

      const docsInOrg = await this.prisma.document.findMany({
        where: docWhere as any,
        select: { id: true, fileName: true },
      });

      const orgDocIds = new Map(docsInOrg.map((d) => [d.id, d.fileName]));
      let effectiveDocIds = [...orgDocIds.keys()];

      if (query.documentIds?.length) {
        effectiveDocIds = effectiveDocIds.filter((id) => query.documentIds!.includes(id));
      }

      if (effectiveDocIds.length === 0) {
        return {
          ok: true,
          value: {
            chunks: [], citations: [], query: query.query,
            retrievalTimeMs: Math.round(performance.now() - startTime), totalMatches: 0,
          },
        };
      }

      let rows: Record<string, unknown>[] = [];
      let scores: Map<string, number> = new Map();

      if (useHybrid && searchTerms) {
        try {
          const queryEmbedding = await this.generateEmbeddings([query.query], organizationId);
          if (queryEmbedding?.[0]) {
            const vectorStr = formatVector(queryEmbedding[0]);
            const hybridSql = `
              WITH vector_results AS (
                SELECT dc.id, dc."documentId", dc.content, dc.sequence,
                       dc.metadata, dc."createdAt",
                       (dc.embedding <=> $1::vector) AS vector_dist,
                       ts_rank(to_tsvector('spanish', dc.content), to_tsquery('spanish', $2)) AS text_rank
                FROM document_chunks dc
                WHERE dc."documentId" = ANY($3::uuid[])
                  AND dc.embedding IS NOT NULL
              ),
              text_results AS (
                SELECT dc.id, dc."documentId", dc.content, dc.sequence,
                       dc.metadata, dc."createdAt",
                       1.0 AS vector_dist,
                       ts_rank(to_tsvector('spanish', dc.content), to_tsquery('spanish', $2)) AS text_rank
                FROM document_chunks dc
                WHERE dc."documentId" = ANY($3::uuid[])
                  AND dc.embedding IS NULL
              ),
              combined AS (
                SELECT * FROM vector_results UNION ALL SELECT * FROM text_results
              )
              SELECT id, "documentId", content, sequence, metadata, "createdAt",
                     CASE
                       WHEN vector_dist < 1.0 THEN (1.0 - vector_dist) * 0.5 + COALESCE(text_rank, 0) * 0.5
                       ELSE COALESCE(text_rank, 0)
                     END AS score
              FROM combined
              ORDER BY score DESC LIMIT $4
            `;

            rows = await this.prisma.$queryRawUnsafe<Record<string, unknown>[]>(
              hybridSql, vectorStr, searchTerms, effectiveDocIds, limit,
            );
            for (const r of rows) {
              scores.set(r.id as string, Number(r.score ?? 0));
            }
          }
        } catch { this.logger.warn("Hybrid search failed"); }
      }

      if (rows.length === 0 && searchTerms) {
        try {
          const sql = `
            SELECT dc.id, dc."documentId", dc.content, dc.sequence,
                   dc.metadata, dc."createdAt",
                   ts_rank(to_tsvector('spanish', dc.content), to_tsquery('spanish', $1)) AS rank
            FROM document_chunks dc
            WHERE dc."documentId" = ANY($2::uuid[])
            ORDER BY rank DESC LIMIT $3
          `;
          rows = await this.prisma.$queryRawUnsafe<Record<string, unknown>[]>(sql, searchTerms, effectiveDocIds, limit);
          for (const r of rows) {
            scores.set(r.id as string, Number(r.rank ?? 0));
          }
        } catch { this.logger.warn("Text search failed"); }
      }

      if (rows.length === 0) {
        const fallback = await this.prisma.documentChunk.findMany({
          where: { documentId: { in: effectiveDocIds } },
          take: limit,
          orderBy: { createdAt: "desc" },
        });
        rows = fallback.map((r) => ({ ...r, score: 0 })) as unknown as Record<string, unknown>[];
      }

      const chunks: DocumentChunk[] = rows.map((r) => this.toDocumentChunk(r));
      const citations: RAGCitation[] = rows.map((r) => ({
        chunkId: r.id as string,
        documentId: r.documentId as string,
        documentTitle: orgDocIds.get(r.documentId as string) ?? "",
        excerpt: (r.content as string).slice(0, 200),
        chunkIndex: Number(r.sequence ?? 0),
        sourceUrl: (r.metadata as Record<string, unknown>)?.sourceUrl as string | undefined,
        commitOrVersion: (r.metadata as Record<string, unknown>)?.commitOrVersion as string | undefined,
      }));

      return {
        ok: true,
        value: {
          chunks,
          citations,
          query: query.query,
          retrievalTimeMs: Math.round(performance.now() - startTime),
          totalMatches: chunks.length,
        },
      };
    } catch (error) {
      return {
        ok: false,
        error: new AppError("RAG_QUERY_ERROR", `RAG query failed: ${(error as Error).message}`),
      };
    }
  }

  async getChunks(
    documentId: string,
    organizationId: OrgId,
    pagination: PaginationParams,
    correlationId: CorrelationId,
  ): Promise<Result<PaginatedResult<DocumentChunk>>> {
    try {
    const page = pagination.page;
    const pageSize = pagination.pageSize;
    const skip = (page - 1) * pageSize;

    const [rows, total] = await Promise.all([
      this.prisma.documentChunk.findMany({
        where: { documentId },
        orderBy: { sequence: "asc" },
        skip,
        take: pageSize,
      }),
      this.prisma.documentChunk.count({ where: { documentId } }),
    ]);

    return {
      ok: true,
      value: {
        items: rows.map((r) => this.toDocumentChunk(r as unknown as Record<string, unknown>)),
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    };
    } catch (error) {
      return {
        ok: false,
        error: new AppError("RAG_GET_CHUNKS_ERROR", `Failed to get chunks: ${(error as Error).message}`),
      };
    }
  }

  async invalidateIndex(
    documentId: string,
    organizationId: OrgId,
    correlationId: CorrelationId,
  ): Promise<Result<void>> {
    try {
      await this.prisma.documentChunk.deleteMany({ where: { documentId } });
      return { ok: true, value: undefined };
    } catch (error) {
      return {
        ok: false,
        error: new AppError("RAG_INVALIDATE_ERROR", `Failed to invalidate index: ${(error as Error).message}`),
      };
    }
  }

  async rebuildIndex(
    organizationId: OrgId,
    projectId: ProjectId,
    correlationId: CorrelationId,
  ): Promise<Result<void>> {
    try {
      const docs = await this.prisma.document.findMany({
        where: { organizationId, status: { not: "deleted" } },
        select: { id: true },
      });
      this.logger.log(`rebuildIndex: ${docs.length} documents found — content must be re-ingested per document`);
      return { ok: true, value: undefined };
    } catch (error) {
      return {
        ok: false,
        error: new AppError("RAG_REBUILD_ERROR", `Failed to rebuild index: ${(error as Error).message}`),
      };
    }
  }
}

export { chunkText };
