-- Migration 018: memberships and environments
-- Adds Membership (N:M User-Organization), Environment model
-- NOTE: All PKs are TEXT (Prisma String @default(uuid()) maps to TEXT in PostgreSQL)

-- 1. Create memberships table
CREATE TABLE IF NOT EXISTS memberships (
  id              TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id         TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  roles           JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_primary      BOOLEAN NOT NULL DEFAULT false,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT uq_memberships_user_org UNIQUE (user_id, organization_id)
);

CREATE INDEX IF NOT EXISTS idx_memberships_user_id ON memberships(user_id);
CREATE INDEX IF NOT EXISTS idx_memberships_organization_id ON memberships(organization_id);

-- Migrate existing 1:1 User→Organization into memberships
INSERT INTO memberships (user_id, organization_id, roles, is_primary, created_at, updated_at)
SELECT id, organization_id, roles, true, created_at, now()
FROM users
WHERE organization_id IS NOT NULL
ON CONFLICT (user_id, organization_id) DO NOTHING;

-- 2. Create environments table
CREATE TABLE IF NOT EXISTS environments (
  id              TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  project_id      TEXT REFERENCES projects(id) ON DELETE CASCADE,
  name            VARCHAR(50) NOT NULL,
  config          JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT uq_environments_org_project_name UNIQUE (organization_id, project_id, name)
);

CREATE INDEX IF NOT EXISTS idx_environments_organization_id ON environments(organization_id);
CREATE INDEX IF NOT EXISTS idx_environments_project_id ON environments(project_id);

-- 3. Add environment_id to tasks
ALTER TABLE tasks
ADD COLUMN IF NOT EXISTS environment_id TEXT REFERENCES environments(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_tasks_environment_id ON tasks(environment_id);

-- 4. Add environment_id to agent_runs
ALTER TABLE agent_runs
ADD COLUMN IF NOT EXISTS environment_id TEXT REFERENCES environments(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_agent_runs_environment_id ON agent_runs(environment_id);

-- 5. Seed default environments for existing projects
INSERT INTO environments (organization_id, project_id, name, config, created_at, updated_at)
SELECT DISTINCT p.organization_id, p.id, 'development', '{}'::jsonb, now(), now()
FROM projects p
WHERE NOT EXISTS (
  SELECT 1 FROM environments e
  WHERE e.project_id = p.id AND e.name = 'development'
)
ON CONFLICT DO NOTHING;

INSERT INTO environments (organization_id, project_id, name, config, created_at, updated_at)
SELECT DISTINCT p.organization_id, p.id, 'staging', '{}'::jsonb, now(), now()
FROM projects p
WHERE NOT EXISTS (
  SELECT 1 FROM environments e
  WHERE e.project_id = p.id AND e.name = 'staging'
)
ON CONFLICT DO NOTHING;

-- 6. RLS policies for new tables
ALTER TABLE memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE environments ENABLE ROW LEVEL SECURITY;

-- Memberships: visible within organization scope (app.current_organization_id is set by backend)
CREATE POLICY memberships_org_read ON memberships
  FOR SELECT USING (
    organization_id = current_setting('app.current_organization_id', true)
  );

CREATE POLICY memberships_org_write ON memberships
  FOR ALL USING (
    organization_id = current_setting('app.current_organization_id', true)
  );

-- Environments: visible within organization scope
CREATE POLICY environments_org_read ON environments
  FOR SELECT USING (
    organization_id = current_setting('app.current_organization_id', true)
  );

CREATE POLICY environments_org_write ON environments
  FOR ALL USING (
    organization_id = current_setting('app.current_organization_id', true)
  );
