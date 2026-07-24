# ADR-0011: RAG with Hybrid Search

## Context

RAG requires retrieving relevant context chunks from documents. The specification mandates hybrid search combining PostgreSQL FTS, vector similarity, metadata filters, and permission filters.

## Decision

Implement RAGService with two-tier search:
1. **Primary**: PostgreSQL `tsquery` on `document_chunks.content` with `ts_rank` ordering
2. **Fallback**: Simple `ORDER BY createdAt DESC` when tsquery fails (empty query, syntax error)

**Key design choices:**
- `document_chunks` table stores chunked content with `sequence` and `metadata` (totalChunks in metadata JSON)
- Content-based FTS uses `to_tsvector('spanish', content)` for Spanish language support
- Isolation: queries filter by `organizationId` through document ownership
- Ingestion: chunking by paragraph boundaries (max 1000 chars per chunk)
- Separate IngestionWorker (BullMQ) for async processing
- `rebuildIndex` returns document list — actual content must be provided separately (Document model stores file metadata, not content)

## Consequences

**Positive:**
- Zero external dependencies for basic search
- Spanish FTS handles natural language queries
- Graceful fallback when FTS fails

**Risks:**
- No vector search until pgvector migration runs
- `Document` model stores file metadata (not content), so rebuild requires external content source
- Chunking is naive (paragraph boundary), no semantic splitting
