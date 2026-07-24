-- ============================================================================
-- 002_pgvector_setup — Vector embeddings, hybrid search indexes, and RLS for
-- memory/RAG tables.
-- ============================================================================

-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Add embedding columns to existing tables
ALTER TABLE memories ADD COLUMN IF NOT EXISTS embedding vector(1536);
ALTER TABLE document_chunks ADD COLUMN IF NOT EXISTS embedding vector(1536);

-- Full-text search indexes
CREATE INDEX IF NOT EXISTS idx_memories_search_text ON memories USING gin (to_tsvector('spanish', coalesce(search_text, '')));
CREATE INDEX IF NOT EXISTS idx_document_chunks_search ON document_chunks USING gin (to_tsvector('spanish', coalesce(content, '')));

-- Composite index for hybrid search (join from chunks → documents → org scope)
CREATE INDEX IF NOT EXISTS idx_document_chunks_org_project ON document_chunks (document_id);
