import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Job } from "bullmq";
import { Logger } from "@nestjs/common";
import { PrismaService } from "../../common/database/prisma.service";
import { OpenRouterAdapter } from "@inverai/provider-adapters";
import { AI_DEFAULTS } from "../../common/ai-config";
import type { CorrelationId } from "@inverai/contracts";

interface IngestionJobData {
  documentId: string;
  content: string;
  orgId: string;
  correlationId?: string;
}

function chunkText(text: string, maxSize = 1000): string[] {
  if (text.length <= maxSize) return [text];
  const chunks: string[] = [];
  const paragraphs = text.split(/\n\n+/);
  let current = "";
  for (const p of paragraphs) {
    const candidate = current ? `${current}\n\n${p}` : p;
    if (candidate.length > maxSize && current.length > 0) {
      chunks.push(current.trim());
      current = p;
    } else {
      current = candidate;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

function formatVector(embedding: number[]): string {
  return `[${embedding.join(",")}]`;
}

const EMBEDDING_BATCH_SIZE = 100;

@Processor("document-ingestion")
export class IngestionWorker extends WorkerHost {
  private readonly logger = new Logger(IngestionWorker.name);
  private readonly embeddingAdapter: OpenRouterAdapter | null;

  constructor(private readonly prisma: PrismaService) {
    super();
    try {
      this.embeddingAdapter = new OpenRouterAdapter();
    } catch {
      this.embeddingAdapter = null;
      this.logger.warn("OpenRouterAdapter no disponible — ingesta sin embeddings");
    }
  }

  private correlationId(job?: Job<IngestionJobData>): CorrelationId {
    const base = job?.data?.correlationId ?? `ingestion-${Date.now()}`;
    return `${base}-${Math.random().toString(36).slice(2, 7)}` as unknown as CorrelationId;
  }

  private async generateEmbeddings(texts: string[]): Promise<number[][] | null> {
    if (!this.embeddingAdapter || texts.length === 0) return null;

    const allEmbeddings: number[][] = [];
    for (let i = 0; i < texts.length; i += EMBEDDING_BATCH_SIZE) {
      const batch = texts.slice(i, i + EMBEDDING_BATCH_SIZE);
      try {
        const result = await this.embeddingAdapter.generateEmbedding(
          batch,
          { model: AI_DEFAULTS.embedding },
          this.correlationId(),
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

  async process(job: Job<IngestionJobData>): Promise<{ processed: boolean; chunks: number; hasEmbeddings: boolean; documentId: string }> {
    const { documentId, content } = job.data;

    if (!content) {
      return { processed: false, chunks: 0, hasEmbeddings: false, documentId };
    }

    await this.prisma.documentChunk.deleteMany({
      where: { documentId },
    });

    const rawChunks = chunkText(content);
    const embeddings = await this.generateEmbeddings(rawChunks);

    let inserted = 0;
    for (let i = 0; i < rawChunks.length; i++) {
      const data: Record<string, unknown> = {
        documentId,
        content: rawChunks[i]!,
        sequence: i,
        metadata: { totalChunks: rawChunks.length },
      };

      if (embeddings && embeddings[i]) {
        data.embedding = formatVector(embeddings[i]!);
      }

      await this.prisma.documentChunk.create({ data: data as any });
      inserted++;
    }

    return {
      processed: true,
      chunks: inserted,
      hasEmbeddings: embeddings !== null,
      documentId,
    };
  }
}
