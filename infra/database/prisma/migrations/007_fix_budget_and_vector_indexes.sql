-- ============================================================================
-- 007_fix_budget_and_vector_indexes.sql
-- Fixes:
--   1. Budget table columns to match current Prisma schema
--   2. Unify vector indexes (HNSW > IVFFLAT, no training step)
--   3. Add missing extensions
-- ============================================================================

-- ── 1. Budget table alignment ──────────────────────────────────
-- Current schema expects: amount DECIMAL(10,2), used DECIMAL(10,2),
-- period TEXT, status TEXT, name TEXT

ALTER TABLE budgets ADD COLUMN IF NOT EXISTS name TEXT DEFAULT 'Untitled';
ALTER TABLE budgets ALTER COLUMN name SET DEFAULT 'Untitled';

ALTER TABLE budgets ADD COLUMN IF NOT EXISTS amount DECIMAL(10, 2) DEFAULT 0.00;
ALTER TABLE budgets ALTER COLUMN amount SET DEFAULT 0.00;

ALTER TABLE budgets ADD COLUMN IF NOT EXISTS used DECIMAL(10, 2) DEFAULT 0.00;
ALTER TABLE budgets ALTER COLUMN used SET DEFAULT 0.00;

ALTER TABLE budgets ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'active';
ALTER TABLE budgets ALTER COLUMN status SET DEFAULT 'active';

-- Migrate data from old columns if they exist (pre-schema-refactor)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'budgets' AND column_name = 'limit_cents') THEN
    UPDATE budgets SET amount = GREATEST(amount, limit_cents::DECIMAL / 100.0) WHERE amount = 0.00;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'budgets' AND column_name = 'used_cents') THEN
    UPDATE budgets SET used = GREATEST(used, used_cents::DECIMAL / 100.0) WHERE used = 0.00;
  END IF;
END $$;

-- Drop old columns safely
ALTER TABLE budgets DROP COLUMN IF EXISTS limit_cents;
ALTER TABLE budgets DROP COLUMN IF EXISTS used_cents;
ALTER TABLE budgets DROP COLUMN IF EXISTS period_start;
ALTER TABLE budgets DROP COLUMN IF EXISTS period_end;
ALTER TABLE budgets DROP COLUMN IF EXISTS project_id;
ALTER TABLE budgets DROP COLUMN IF EXISTS role;
ALTER TABLE budgets DROP COLUMN IF EXISTS enabled;

-- ── 2. Vector index unification ────────────────────────────────
-- Replace IVFFLAT (needs training step, lower accuracy) with HNSW
DROP INDEX IF EXISTS idx_memories_embedding;
DROP INDEX IF EXISTS idx_document_chunks_embedding;

CREATE INDEX IF NOT EXISTS idx_memories_embedding
  ON memories USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 200);

CREATE INDEX IF NOT EXISTS idx_document_chunks_embedding
  ON document_chunks USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 200);

-- ── 3. Missing extensions ──────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ── 4. Not-null constraints ────────────────────────────────────
ALTER TABLE budgets ALTER COLUMN name SET NOT NULL;
ALTER TABLE budgets ALTER COLUMN amount SET NOT NULL;
ALTER TABLE budgets ALTER COLUMN used SET NOT NULL;
ALTER TABLE budgets ALTER COLUMN status SET NOT NULL;
ALTER TABLE budgets ALTER COLUMN period SET NOT NULL;
