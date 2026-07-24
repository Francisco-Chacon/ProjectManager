-- ============================================================================
-- 005_add_fks_and_encrypted_api_key — Add FK constraints, encrypted apiKey column
-- ============================================================================

-- ── 1. Provider: replace plaintext api_key with encrypted column ─

ALTER TABLE providers ADD COLUMN IF NOT EXISTS api_key_encrypted BYTEA;
ALTER TABLE providers DROP COLUMN IF EXISTS api_key;

-- ── 2. AIModel: add FK to providers ───────────────────────────

ALTER TABLE ai_models ADD CONSTRAINT fk_ai_model_provider
  FOREIGN KEY (provider_id) REFERENCES providers(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_ai_models_provider ON ai_models(provider_id);

-- ── 3. MemoryLink: add FKs to memories and agent_runs ─────────

ALTER TABLE memory_links ADD CONSTRAINT fk_memory_link_memory
  FOREIGN KEY (memory_id) REFERENCES memories(id) ON DELETE CASCADE;

ALTER TABLE memory_links ADD CONSTRAINT fk_memory_link_agent_run
  FOREIGN KEY (agent_run_id) REFERENCES agent_runs(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_memory_links_memory ON memory_links(memory_id);
CREATE INDEX IF NOT EXISTS idx_memory_links_agent_run ON memory_links(agent_run_id);

-- ── 4. Comment on encrypted column ────────────────────────────

COMMENT ON COLUMN providers.api_key_encrypted IS
  'AES-256-GCM encrypted API key. NULL if no key configured. Decrypted at application layer using ENCRYPTION_KEY env var.';
