-- ============================================================================
-- 001_rls_policies — Row Level Security on all operational tables
-- ============================================================================
-- IMPORTANT: The backend MUST call on every connection:
--   SELECT set_config('app.current_organization_id', '<org-uuid>', true);
-- before executing any query. Without this, RLS policies will return zero rows.
-- ============================================================================

-- ── Core ───────────────────────────────────────────────────────

ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON organizations
  FOR ALL USING (id = current_setting('app.current_organization_id')::uuid);

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON users
  FOR ALL USING (organization_id = current_setting('app.current_organization_id')::uuid);

ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON projects
  FOR ALL USING (organization_id = current_setting('app.current_organization_id')::uuid);

-- ── Repositories ───────────────────────────────────────────────

ALTER TABLE repositories ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON repositories
  FOR ALL USING (organization_id = current_setting('app.current_organization_id')::uuid);

-- ── Conversations & messages ───────────────────────────────────

ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON conversations
  FOR ALL USING (organization_id = current_setting('app.current_organization_id')::uuid);

ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY conversation_org_scope ON messages
  FOR ALL USING (
    conversation_id IN (
      SELECT id FROM conversations
      WHERE organization_id = current_setting('app.current_organization_id')::uuid
    )
  );

ALTER TABLE attachments ENABLE ROW LEVEL SECURITY;
CREATE POLICY message_org_scope ON attachments
  FOR ALL USING (
    message_id IN (
      SELECT id FROM messages
      WHERE conversation_id IN (
        SELECT id FROM conversations
        WHERE organization_id = current_setting('app.current_organization_id')::uuid
      )
    )
  );

-- ── Requirements ───────────────────────────────────────────────

ALTER TABLE requirements ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON requirements
  FOR ALL USING (organization_id = current_setting('app.current_organization_id')::uuid);

-- ── Tasks & agent runs ────────────────────────────────────────

ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON tasks
  FOR ALL USING (organization_id = current_setting('app.current_organization_id')::uuid);

ALTER TABLE agent_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY task_org_scope ON agent_runs
  FOR ALL USING (
    task_id IN (
      SELECT id FROM tasks
      WHERE organization_id = current_setting('app.current_organization_id')::uuid
    )
  );

ALTER TABLE tool_calls ENABLE ROW LEVEL SECURITY;
CREATE POLICY agent_run_org_scope ON tool_calls
  FOR ALL USING (
    agent_run_id IN (
      SELECT id FROM agent_runs
      WHERE task_id IN (
        SELECT id FROM tasks
        WHERE organization_id = current_setting('app.current_organization_id')::uuid
      )
    )
  );

-- ── Pull requests ─────────────────────────────────────────────

ALTER TABLE pull_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY task_org_scope ON pull_requests
  FOR ALL USING (
    task_id IN (
      SELECT id FROM tasks
      WHERE organization_id = current_setting('app.current_organization_id')::uuid
    )
  );

-- ── Memories ──────────────────────────────────────────────────

ALTER TABLE memories ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON memories
  FOR ALL USING (organization_id = current_setting('app.current_organization_id')::uuid);

ALTER TABLE memory_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY memory_org_scope ON memory_links
  FOR ALL USING (
    memory_id IN (
      SELECT id FROM memories
      WHERE organization_id = current_setting('app.current_organization_id')::uuid
    )
  );

-- ── Documents ─────────────────────────────────────────────────

ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON documents
  FOR ALL USING (organization_id = current_setting('app.current_organization_id')::uuid);

ALTER TABLE document_chunks ENABLE ROW LEVEL SECURITY;
CREATE POLICY document_org_scope ON document_chunks
  FOR ALL USING (
    document_id IN (
      SELECT id FROM documents
      WHERE organization_id = current_setting('app.current_organization_id')::uuid
    )
  );

-- ── Skills ────────────────────────────────────────────────────

ALTER TABLE skills ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON skills
  FOR ALL USING (organization_id = current_setting('app.current_organization_id')::uuid);

-- ── Providers & models ────────────────────────────────────────

ALTER TABLE providers ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON providers
  FOR ALL USING (organization_id = current_setting('app.current_organization_id')::uuid);

ALTER TABLE ai_models ENABLE ROW LEVEL SECURITY;
CREATE POLICY provider_org_scope ON ai_models
  FOR ALL USING (
    provider_id IN (
      SELECT id FROM providers
      WHERE organization_id = current_setting('app.current_organization_id')::uuid
    )
  );

-- ── Budgets ───────────────────────────────────────────────────

ALTER TABLE budgets ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON budgets
  FOR ALL USING (organization_id = current_setting('app.current_organization_id')::uuid);

-- ── Audit events ──────────────────────────────────────────────

ALTER TABLE audit_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON audit_events
  FOR ALL USING (organization_id = current_setting('app.current_organization_id')::uuid);

-- ── System settings ───────────────────────────────────────────

ALTER TABLE system_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON system_settings
  FOR ALL USING (organization_id = current_setting('app.current_organization_id')::uuid);

-- ── Roles ─────────────────────────────────────────────────────

ALTER TABLE roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON roles
  FOR ALL USING (organization_id = current_setting('app.current_organization_id')::uuid);

ALTER TABLE role_permissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY role_org_scope ON role_permissions
  FOR ALL USING (
    role_id IN (
      SELECT id FROM roles
      WHERE organization_id = current_setting('app.current_organization_id')::uuid
    )
  );

-- ============================================================================
-- Tables WITHOUT organization_id (global registries)
-- RLS is NOT applied — access controlled at application level.
-- ============================================================================
-- - component_registry
--   No org_id by design. If per-org isolation is needed, add org_id column.
