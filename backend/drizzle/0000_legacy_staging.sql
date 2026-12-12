-- FoodOps first PostgreSQL migration baseline.
-- Deliberately non-destructive: no existing database is truncated or dropped.
-- This baseline imports the SQLite table shapes as JSONB payload rows first;
-- typed domain tables are added in subsequent reviewed migrations.
CREATE TABLE IF NOT EXISTS foodops_migration_ledger (
  migration_key text PRIMARY KEY,
  source_table_count integer NOT NULL,
  source_tables jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS foodops_legacy_import_rows (
  source_table text NOT NULL,
  source_id text NOT NULL,
  organization_id text,
  outlet_id text,
  user_id text,
  payload jsonb NOT NULL,
  imported_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(source_table, source_id)
);
CREATE INDEX IF NOT EXISTS foodops_legacy_import_tenant_idx
  ON foodops_legacy_import_rows(organization_id, outlet_id, source_table);
