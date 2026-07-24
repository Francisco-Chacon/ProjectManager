-- ============================================================================
-- 008_add_retrieval_events.sql
-- Adds:
--   1. retrieval_events table for tracking memory retrievals
--   2. Deletion proof log table for verifiable deletion
-- ============================================================================

-- ── 1. Retrieval events ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS retrieval_events (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  memory_id        UUID NOT NULL REFERENCES memories(id) ON DELETE CASCADE,
  organization_id  UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  query            TEXT,
  context          TEXT,
  relevance_score  DOUBLE PRECISION,
  was_useful       BOOLEAN,
  source           TEXT DEFAULT 'retrieve',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_retrieval_events_memory_id ON retrieval_events(memory_id);
CREATE INDEX IF NOT EXISTS idx_retrieval_events_organization_id ON retrieval_events(organization_id);
CREATE INDEX IF NOT EXISTS idx_retrieval_events_created_at ON retrieval_events(created_at);

-- ── 2. Deletion proofs (verifiable deletion) ───────────────────
CREATE TABLE IF NOT EXISTS deletion_proofs (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_type    TEXT NOT NULL,
  resource_id      TEXT NOT NULL,
  organization_id  UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  content_hash     TEXT NOT NULL,
  deleted_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  deletion_key     TEXT NOT NULL DEFAULT encode(gen_random_bytes(32), 'hex')
);

CREATE INDEX IF NOT EXISTS idx_deletion_proofs_resource ON deletion_proofs(resource_type, resource_id);
CREATE INDEX IF NOT EXISTS idx_deletion_proofs_org ON deletion_proofs(organization_id);

-- ── 3. Enable RLS ─────────────────────────────────────────────
ALTER TABLE retrieval_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE deletion_proofs ENABLE ROW LEVEL SECURITY;

-- RLS policies
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'retrieval_events' AND policyname = 'retrieval_events_org_isolation') THEN
    CREATE POLICY retrieval_events_org_isolation ON retrieval_events
      USING (organization_id = current_setting('app.current_organization_id')::UUID);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'deletion_proofs' AND policyname = 'deletion_proofs_org_isolation') THEN
    CREATE POLICY deletion_proofs_org_isolation ON deletion_proofs
      USING (organization_id = current_setting('app.current_organization_id')::UUID);
  END IF;
END $$;
