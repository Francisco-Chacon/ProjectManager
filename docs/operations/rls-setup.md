# Row Level Security Setup

## Enable RLS

Execute the migration file against the database:

```bash
psql -U inverai -d inverai -f infra/database/prisma/migrations/001_rls_policies.sql
```

## How RLS Works

- Each session sets `app.current_organization_id` via `set_config()`
- All tables have policies that restrict rows to the current organization
- The backend middleware (`org-context.middleware.ts`) is responsible for setting this variable

## Current State

- Migration file exists but hasn't been executed
- Application-level filtering is used as fallback (`WHERE organizationId = ?`)
- To enable: run the migration, then set `RLS_ENABLED=true` in .env

## Verification

```sql
-- Test as org A user
SET app.current_organization_id = 'org-a-uuid';
SELECT * FROM conversations; -- Should only show org A conversations

-- Test cross-org access (should return empty)
SET app.current_organization_id = 'org-b-uuid';
SELECT * FROM conversations WHERE organization_id = 'org-a-uuid'; -- Should return 0 rows
```
