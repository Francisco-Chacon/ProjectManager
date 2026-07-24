-- ============================================================================
-- 004_fix_rls_and_fks — Clean up dead RLS, add missing RLS, fix FK references
-- ============================================================================
-- This migration:
-- 1. Drops RLS policies on tables that no longer exist in the schema
-- 2. Fixes models → ai_models table name reference
-- 3. Adds RLS for system_settings, roles, role_permissions, ai_models
-- ============================================================================

-- ── 1. Drop RLS on deleted tables ────────────────────────────

DROP POLICY IF EXISTS org_isolation ON memberships;
ALTER TABLE IF EXISTS memberships NO FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS memberships DISABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS repo_access ON repository_permissions;
ALTER TABLE IF EXISTS repository_permissions NO FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS repository_permissions DISABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS requirement_org_scope ON requirement_versions;
ALTER TABLE IF EXISTS requirement_versions NO FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS requirement_versions DISABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS agent_run_org_scope ON run_steps;
ALTER TABLE IF EXISTS run_steps NO FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS run_steps DISABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS memory_org_scope ON memory_conflicts;
ALTER TABLE IF EXISTS memory_conflicts NO FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS memory_conflicts DISABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS skill_org_scope ON skill_versions;
ALTER TABLE IF EXISTS skill_versions NO FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS skill_versions DISABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS org_isolation ON approvals;
ALTER TABLE IF EXISTS approvals NO FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS approvals DISABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS org_isolation ON issues;
ALTER TABLE IF EXISTS issues NO FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS issues DISABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS org_isolation ON decisions;
ALTER TABLE IF EXISTS decisions NO FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS decisions DISABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS org_isolation ON adrs;
ALTER TABLE IF EXISTS adrs NO FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS adrs DISABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS org_isolation ON artifacts;
ALTER TABLE IF EXISTS artifacts NO FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS artifacts DISABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS org_isolation ON provider_policies;
ALTER TABLE IF EXISTS provider_policies NO FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS provider_policies DISABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS org_isolation ON retention_policies;
ALTER TABLE IF EXISTS retention_policies NO FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS retention_policies DISABLE ROW LEVEL SECURITY;

-- From 002_pgvector_setup
DROP POLICY IF EXISTS memory_versions_org_isolation ON memory_versions;
ALTER TABLE IF EXISTS memory_versions NO FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS memory_versions DISABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS retrieval_events_org_isolation ON retrieval_events;
ALTER TABLE IF EXISTS retrieval_events NO FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS retrieval_events DISABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS ingestion_jobs_org_isolation ON ingestion_jobs;
ALTER TABLE IF EXISTS ingestion_jobs NO FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS ingestion_jobs DISABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS document_versions_org_isolation ON document_versions;
ALTER TABLE IF EXISTS document_versions NO FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS document_versions DISABLE ROW LEVEL SECURITY;

-- ── 2. Fix models → ai_models RLS ────────────────────────────

-- Drop old policy targeting 'models' (which was renamed to 'ai_models')
DROP POLICY IF EXISTS provider_org_scope ON models;

-- Re-create on the correct table name
ALTER TABLE ai_models ENABLE ROW LEVEL SECURITY;
CREATE POLICY provider_org_scope ON ai_models
  FOR ALL USING (
    provider_id IN (
      SELECT id FROM providers
      WHERE organization_id = current_setting('app.current_organization_id')::uuid
    )
  );

-- ── 3. Add missing RLS for new tables ────────────────────────

ALTER TABLE system_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON system_settings
  FOR ALL USING (organization_id = current_setting('app.current_organization_id')::uuid);

ALTER TABLE roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON roles
  FOR ALL USING (organization_id = current_setting('app.current_organization_id')::uuid);

ALTER TABLE role_permissions ENABLE ROW LEVEL SECURITY;
-- role_permissions has no org_id; filtered by role FK
CREATE POLICY role_org_scope ON role_permissions
  FOR ALL USING (
    role_id IN (
      SELECT id FROM roles
      WHERE organization_id = current_setting('app.current_organization_id')::uuid
    )
  );
