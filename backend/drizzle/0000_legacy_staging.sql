-- FoodOps PostgreSQL baseline.
-- Non-destructive: source SQLite files are never modified or deleted.
CREATE TABLE IF NOT EXISTS users (
  id text PRIMARY KEY, name text NOT NULL, email text NOT NULL,
  password_hash text NOT NULL, role text NOT NULL DEFAULT 'member',
  disabled boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_unique ON users (lower(email));

CREATE TABLE IF NOT EXISTS organizations (
  id text PRIMARY KEY, name text NOT NULL, slug text NOT NULL UNIQUE,
  owner_user_id text NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS organizations_owner_idx ON organizations(owner_user_id);

CREATE TABLE IF NOT EXISTS organization_members (
  id text PRIMARY KEY, organization_id text NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL, status text NOT NULL DEFAULT 'active',
  permissions_json jsonb NOT NULL DEFAULT '{}'::jsonb, joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(organization_id,user_id)
);
CREATE INDEX IF NOT EXISTS organization_members_user_status_idx ON organization_members(user_id,status);

CREATE TABLE IF NOT EXISTS outlets (
  id text PRIMARY KEY, organization_id text NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name text NOT NULL, code text NOT NULL, address text, city text, state text, pincode text,
  status text NOT NULL DEFAULT 'active', created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(organization_id,code)
);
CREATE INDEX IF NOT EXISTS outlets_org_status_idx ON outlets(organization_id,status);

CREATE TABLE IF NOT EXISTS outlet_members (
  outlet_id text NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  member_id text NOT NULL REFERENCES organization_members(id) ON DELETE CASCADE,
  PRIMARY KEY(outlet_id,member_id)
);

CREATE TABLE IF NOT EXISTS sessions (
  id text PRIMARY KEY, user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  organization_id text NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  outlet_id text NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_user_expiry_idx ON sessions(user_id,expires_at);

CREATE TABLE IF NOT EXISTS records (
  id text PRIMARY KEY, organization_id text NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  outlet_id text NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tool_id text NOT NULL, module_id integer NOT NULL, title text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb, created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS records_org_outlet_created_idx ON records(organization_id,outlet_id,created_at DESC);
CREATE INDEX IF NOT EXISTS records_user_tool_idx ON records(user_id,tool_id);

CREATE TABLE IF NOT EXISTS workspace_audit_logs (
  id text PRIMARY KEY, organization_id text NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  actor_user_id text NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  action text NOT NULL, resource_type text NOT NULL, resource_id text,
  metadata_json jsonb NOT NULL DEFAULT '{}'::jsonb, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS workspace_audit_logs_org_created_idx ON workspace_audit_logs(organization_id,created_at DESC);

CREATE TABLE IF NOT EXISTS workspace_invitations (
  id text PRIMARY KEY, organization_id text NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  email text NOT NULL, role text NOT NULL, token_hash text NOT NULL UNIQUE,
  invited_by text NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  expires_at timestamptz NOT NULL, accepted_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS workspace_invitations_org_email_idx ON workspace_invitations(organization_id,email);

-- Immutable source staging: every legacy table/row is preserved as JSONB first.
CREATE TABLE IF NOT EXISTS foodops_migration_ledger (
  migration_key text PRIMARY KEY, source_table_count integer NOT NULL,
  source_tables jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS foodops_legacy_import_rows (
  source_table text NOT NULL, source_id text NOT NULL, organization_id text,
  outlet_id text, user_id text, payload jsonb NOT NULL,
  imported_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(source_table,source_id)
);
CREATE INDEX IF NOT EXISTS foodops_legacy_import_tenant_idx
  ON foodops_legacy_import_rows(organization_id,outlet_id,source_table);

CREATE TABLE IF NOT EXISTS foodops_migration_table_metadata (
  source_table text PRIMARY KEY,
  columns_json jsonb NOT NULL,
  primary_key_json jsonb NOT NULL,
  unique_indexes_json jsonb NOT NULL,
  foreign_keys_json jsonb NOT NULL,
  imported_rows bigint NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
