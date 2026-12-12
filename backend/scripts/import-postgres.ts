import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import pg from "pg";

type ExportFile = {
  format: string;
  primaryKeys: Record<string, string[]>;
  tables: Record<string, Record<string, unknown>[]>;
};
const inputPath = process.env.SQLITE_EXPORT_FILE || process.argv[2];
const databaseUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!inputPath || !databaseUrl) throw new Error("Set SQLITE_EXPORT_FILE and DIRECT_URL (or DATABASE_URL) before import.");
const raw = await readFile(inputPath, "utf8");
const checksum = createHash("sha256").update(raw).digest("hex");
const parsed = JSON.parse(raw) as ExportFile;
if (parsed.format !== "foodops-sqlite-export-v2" || !parsed.tables || !parsed.primaryKeys) {
  throw new Error("Unsupported export format. Re-create the export with npm run db:export.");
}
const client = new pg.Client({ connectionString: databaseUrl, application_name: "foodops-migration-import" });
await client.connect();
try {
  await client.query("BEGIN");
  await client.query(`CREATE TABLE IF NOT EXISTS foodops_legacy_import_rows (
    source_table text NOT NULL, source_id text NOT NULL, organization_id text, outlet_id text, user_id text,
    payload jsonb NOT NULL, imported_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(source_table,source_id)
  )`);
  await client.query(`CREATE TABLE IF NOT EXISTS foodops_migration_ledger (
    migration_key text PRIMARY KEY, source_table_count integer NOT NULL, source_tables jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  )`);
  const summary: Record<string, number> = {};
  for (const [table, rows] of Object.entries(parsed.tables)) {
    const pk = parsed.primaryKeys[table] ?? [];
    if (!pk.length) throw new Error(`Table ${table} has no declared primary key; refusing an unstable import.`);
    summary[table] = rows.length;
    for (const row of rows) {
      const keyValues = pk.map(column => row[column]);
      if (keyValues.some(value => value === null || value === undefined)) {
        throw new Error(`Table ${table} contains a row with a null primary-key value.`);
      }
      const sourceId = pk.length === 1 ? String(keyValues[0]) : JSON.stringify(keyValues);
      await client.query(
        `INSERT INTO foodops_legacy_import_rows(source_table,source_id,organization_id,outlet_id,user_id,payload)
         VALUES($1,$2,$3,$4,$5,$6::jsonb) ON CONFLICT(source_table,source_id) DO NOTHING`,
        [table, sourceId, row.organization_id ?? null, row.outlet_id ?? null, row.user_id ?? null, JSON.stringify(row)],
      );
    }
  }

  // Materialize identity and workspace data into relational PostgreSQL tables.
  // Domain rows remain in the immutable staging table until their own typed
  // constraints and ownership mappings have been reconciled.
  const has = (name: string) => Object.hasOwn(parsed.tables, name);
  if (has("users")) {
    await client.query(`INSERT INTO users(id,name,email,password_hash,role,disabled,created_at)
      SELECT payload->>'id',payload->>'name',lower(payload->>'email'),payload->>'password_hash',
        COALESCE(payload->>'role','member'),(payload->>'disabled' IN ('1','true')),
        COALESCE(NULLIF(payload->>'created_at','')::timestamptz,now())
      FROM foodops_legacy_import_rows WHERE source_table='users'
      ON CONFLICT(id) DO NOTHING`);
  }
  if (has("organizations")) {
    await client.query(`INSERT INTO organizations(id,name,slug,owner_user_id,created_at)
      SELECT payload->>'id',payload->>'name',payload->>'slug',payload->>'owner_user_id',
        COALESCE(NULLIF(payload->>'created_at','')::timestamptz,now())
      FROM foodops_legacy_import_rows WHERE source_table='organizations'
      ON CONFLICT(id) DO NOTHING`);
  }
  if (has("organization_members")) {
    await client.query(`INSERT INTO organization_members(id,organization_id,user_id,role,status,permissions_json,joined_at)
      SELECT payload->>'id',payload->>'organization_id',payload->>'user_id',payload->>'role',
        COALESCE(payload->>'status','active'),
        CASE WHEN jsonb_typeof(payload->'permissions_json')='object' THEN payload->'permissions_json'
          WHEN COALESCE(payload->>'permissions_json','')='' THEN '{}'::jsonb
          ELSE (payload->>'permissions_json')::jsonb END,
        COALESCE(NULLIF(payload->>'joined_at','')::timestamptz,now())
      FROM foodops_legacy_import_rows WHERE source_table='organization_members'
      ON CONFLICT(id) DO NOTHING`);
  }
  if (has("outlets")) {
    await client.query(`INSERT INTO outlets(id,organization_id,name,code,address,city,state,pincode,status,created_at)
      SELECT payload->>'id',payload->>'organization_id',payload->>'name',payload->>'code',
        payload->>'address',payload->>'city',payload->>'state',payload->>'pincode',
        COALESCE(payload->>'status','active'),COALESCE(NULLIF(payload->>'created_at','')::timestamptz,now())
      FROM foodops_legacy_import_rows WHERE source_table='outlets'
      ON CONFLICT(id) DO NOTHING`);
  }
  if (has("outlet_members")) {
    await client.query(`INSERT INTO outlet_members(outlet_id,member_id)
      SELECT payload->>'outlet_id',payload->>'member_id'
      FROM foodops_legacy_import_rows WHERE source_table='outlet_members'
      ON CONFLICT(outlet_id,member_id) DO NOTHING`);
  }
  if (has("sessions")) {
    await client.query(`INSERT INTO sessions(id,user_id,organization_id,outlet_id,expires_at,created_at)
      SELECT p.payload->>'id',p.payload->>'user_id',m.organization_id,o.id,
        to_timestamp((p.payload->>'expires_at')::double precision),
        COALESCE(NULLIF(p.payload->>'created_at','')::timestamptz,now())
      FROM foodops_legacy_import_rows p
      JOIN organization_members m ON m.user_id=p.payload->>'user_id' AND m.status='active'
      JOIN outlets o ON o.organization_id=m.organization_id AND o.status='active'
      WHERE p.source_table='sessions'
      ON CONFLICT(id) DO NOTHING`);
  }
  if (has("workspace_audit_logs")) {
    await client.query(`INSERT INTO workspace_audit_logs(id,organization_id,actor_user_id,action,resource_type,resource_id,metadata_json,created_at)
      SELECT payload->>'id',payload->>'organization_id',payload->>'actor_user_id',payload->>'action',
        payload->>'resource_type',payload->>'resource_id',
        CASE WHEN jsonb_typeof(payload->'metadata_json')='object' THEN payload->'metadata_json'
          WHEN COALESCE(payload->>'metadata_json','')='' THEN '{}'::jsonb
          ELSE (payload->>'metadata_json')::jsonb END,
        COALESCE(NULLIF(payload->>'created_at','')::timestamptz,now())
      FROM foodops_legacy_import_rows WHERE source_table='workspace_audit_logs'
      ON CONFLICT(id) DO NOTHING`);
  }
  if (has("workspace_invitations")) {
    await client.query(`INSERT INTO workspace_invitations(id,organization_id,email,role,token_hash,invited_by,expires_at,accepted_at,created_at)
      SELECT payload->>'id',payload->>'organization_id',lower(payload->>'email'),payload->>'role',
        payload->>'token_hash',payload->>'invited_by',
        CASE WHEN payload->>'expires_at' ~ '^[0-9]+
    await client.query(`INSERT INTO records(id,organization_id,outlet_id,user_id,tool_id,module_id,title,payload,created_at,updated_at)
      SELECT p.payload->>'id',m.organization_id,o.id,p.payload->>'user_id',p.payload->>'tool_id',
        COALESCE((p.payload->>'module_id')::integer,0),COALESCE(p.payload->>'title','Untitled'),
        CASE WHEN COALESCE(p.payload->>'payload','')='' THEN '{}'::jsonb ELSE (p.payload->>'payload')::jsonb END,
        COALESCE(NULLIF(p.payload->>'created_at','')::timestamptz,now()),
        COALESCE(NULLIF(p.payload->>'updated_at','')::timestamptz,now())
      FROM foodops_legacy_import_rows p
      JOIN organization_members m ON m.user_id=p.payload->>'user_id' AND m.status='active'
      JOIN outlets o ON o.organization_id=m.organization_id AND o.status='active'
      WHERE p.source_table='records'
      ON CONFLICT(id) DO NOTHING`);
  }
  await client.query(
    "INSERT INTO foodops_migration_ledger(migration_key,source_table_count,source_tables) VALUES($1,$2,$3::jsonb) ON CONFLICT(migration_key) DO NOTHING",
    [checksum, Object.keys(summary).length, JSON.stringify(summary)],
  );
  await client.query("COMMIT");
  process.stdout.write(JSON.stringify({
    checksum, stagedTables: Object.keys(summary).length, counts: summary,
    relationalTables: ["users","organizations","organization_members","outlets","outlet_members","sessions","records"].filter(has),
    note: "Identity/workspace/records materialized. Domain tables remain staged pending typed migrations and reconciliation.",
  }, null, 2) + "\n");
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  await client.end();
}
 THEN to_timestamp((payload->>'expires_at')::double precision)
          ELSE (payload->>'expires_at')::timestamptz END,
        NULLIF(payload->>'accepted_at','')::timestamptz,
        COALESCE(NULLIF(payload->>'created_at','')::timestamptz,now())
      FROM foodops_legacy_import_rows WHERE source_table='workspace_invitations'
      ON CONFLICT(id) DO NOTHING`);
  }
  if (has("records")) {
    await client.query(`INSERT INTO records(id,organization_id,outlet_id,user_id,tool_id,module_id,title,payload,created_at,updated_at)
      SELECT p.payload->>'id',m.organization_id,o.id,p.payload->>'user_id',p.payload->>'tool_id',
        COALESCE((p.payload->>'module_id')::integer,0),COALESCE(p.payload->>'title','Untitled'),
        CASE WHEN jsonb_typeof(p.payload->'payload')='object' THEN p.payload->'payload' ELSE '{}'::jsonb END,
        COALESCE(NULLIF(p.payload->>'created_at','')::timestamptz,now()),
        COALESCE(NULLIF(p.payload->>'updated_at','')::timestamptz,now())
      FROM foodops_legacy_import_rows p
      JOIN organization_members m ON m.user_id=p.payload->>'user_id' AND m.status='active'
      JOIN outlets o ON o.organization_id=m.organization_id AND o.status='active'
      WHERE p.source_table='records'
      ON CONFLICT(id) DO NOTHING`);
  }
  await client.query(
    "INSERT INTO foodops_migration_ledger(migration_key,source_table_count,source_tables) VALUES($1,$2,$3::jsonb) ON CONFLICT(migration_key) DO NOTHING",
    [checksum, Object.keys(summary).length, JSON.stringify(summary)],
  );
  await client.query("COMMIT");
  process.stdout.write(JSON.stringify({
    checksum, stagedTables: Object.keys(summary).length, counts: summary,
    relationalTables: ["users","organizations","organization_members","outlets","outlet_members","sessions","records"].filter(has),
    note: "Identity/workspace/records materialized. Domain tables remain staged pending typed migrations and reconciliation.",
  }, null, 2) + "\n");
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  await client.end();
}
