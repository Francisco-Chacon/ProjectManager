-- Migration 019: requirement repository association
-- Adds repository_id to requirements to declare the target repo at
-- requirement creation time, so approving can auto-create the issue there.

ALTER TABLE requirements
ADD COLUMN IF NOT EXISTS repository_id TEXT REFERENCES repositories(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_requirements_repository_id ON requirements(repository_id);
