-- Enable RLS on all tenant-isolated tables
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE repositories ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE requirements ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE tool_calls ENABLE ROW LEVEL SECURITY;
ALTER TABLE pull_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE memories ENABLE ROW LEVEL SECURITY;
ALTER TABLE memory_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE retrieval_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE deletion_proofs ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_models ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE component_registry ENABLE ROW LEVEL SECURITY;

-- Helper: set current org_id (called by the app after auth)
CREATE TABLE IF NOT EXISTS session_context (
  id BIGSERIAL PRIMARY KEY,
  organization_id UUID NOT NULL,
  user_id UUID,
  role TEXT
);

-- Policy: users can only see their own organization's data
CREATE OR REPLACE FUNCTION current_org_id() RETURNS UUID AS $$
  SELECT organization_id FROM session_context ORDER BY id DESC LIMIT 1;
$$ LANGUAGE SQL STABLE;

-- Tenant isolation policies (applied via RLS)
-- Each table gets: USING (organization_id = current_org_id())

DO $$
DECLARE
  tables_with_org TEXT[] := ARRAY[
    'organizations', 'users', 'projects', 'repositories', 'conversations',
    'requirements', 'tasks', 'agent_runs', 'pull_requests', 'memories',
    'retrieval_events', 'deletion_proofs', 'documents', 'skills',
    'audit_events', 'budgets', 'providers', 'ai_models',
    'system_settings', 'roles'
  ];
  t TEXT;
BEGIN
  FOREACH t IN ARRAY tables_with_org
  LOOP
    EXECUTE format(
      'DROP POLICY IF EXISTS tenant_isolation ON %I;
       CREATE POLICY tenant_isolation ON %I
         FOR ALL
         USING (organization_id = current_org_id());',
      t, t
    );
  END LOOP;
END $$;

-- Messages: isolated via conversation -> organization
CREATE POLICY tenant_isolation_messages ON messages
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM conversations c
      WHERE c.id = conversation_id AND c.organization_id = current_org_id()
    )
  );

-- Tool calls: isolated via agent_run -> task -> project -> organization
CREATE POLICY tenant_isolation_tool_calls ON tool_calls
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM agent_runs ar
      JOIN tasks t ON t.id = ar.task_id
      WHERE ar.id = agent_run_id AND t.organization_id = current_org_id()
    )
  );

-- Memory links: isolated via memory -> organization
CREATE POLICY tenant_isolation_memory_links ON memory_links
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM memories m
      WHERE m.id = memory_id AND m.organization_id = current_org_id()
    )
  );

-- Document chunks: isolated via document -> organization
CREATE POLICY tenant_isolation_document_chunks ON document_chunks
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM documents d
      WHERE d.id = document_id AND d.organization_id = current_org_id()
    )
  );

-- Role permissions: isolated via role -> organization
CREATE POLICY tenant_isolation_role_permissions ON role_permissions
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM roles r
      WHERE r.id = role_id AND r.organization_id = current_org_id()
    )
  );

-- Component registry: no org isolation needed (global), but restrict writes
CREATE POLICY read_only_component_registry ON component_registry
  FOR SELECT
  USING (true);
