import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import pg from "pg";

const inputPath = process.env.SQLITE_EXPORT_FILE || process.argv[2];
const databaseUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!inputPath || !databaseUrl) throw new Error("Set SQLITE_EXPORT_FILE and DIRECT_URL (or DATABASE_URL) before import.");
const raw = await readFile(inputPath, "utf8");
const checksum = createHash("sha256").update(raw).digest("hex");
const parsed = JSON.parse(raw) as {format:string;tables:Record<string, Record<string, unknown>[]>};
if (parsed.format !== "foodops-sqlite-export-v1" || !parsed.tables) throw new Error("Unsupported export format.");
const client = new pg.Client({ connectionString: databaseUrl, application_name: "foodops-migration-import" });
await client.connect();
try {
  await client.query("BEGIN");
  await client.query(`CREATE TABLE IF NOT EXISTS foodops_legacy_import_rows (source_table text NOT NULL, source_id text NOT NULL, organization_id text, outlet_id text, user_id text, payload jsonb NOT NULL, imported_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(source_table,source_id))`);
  await client.query("CREATE TABLE IF NOT EXISTS foodops_migration_ledger (migration_key text PRIMARY KEY, source_table_count integer NOT NULL, source_tables jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now())");
  const summary: Record<string, number> = {};
  for (const [table, rows] of Object.entries(parsed.tables)) {
    summary[table] = rows.length;
    for (const row of rows) {
      const id = String(row.id ?? row.ID ?? "");
      if (!id) throw new Error(`Row in ${table} has no stable id; import aborted.`);
      await client.query(`INSERT INTO foodops_legacy_import_rows(source_table,source_id,organization_id,outlet_id,user_id,payload) VALUES($1,$2,$3,$4,$5,$6::jsonb) ON CONFLICT(source_table,source_id) DO NOTHING`, [table,id,row.organization_id ?? null,row.outlet_id ?? null,row.user_id ?? null,JSON.stringify(row)]);
    }
  }
  await client.query("INSERT INTO foodops_migration_ledger(migration_key,source_table_count,source_tables) VALUES($1,$2,$3::jsonb) ON CONFLICT(migration_key) DO NOTHING", [checksum,Object.keys(summary).length,JSON.stringify(summary)]);
  await client.query("COMMIT");
  process.stdout.write(JSON.stringify({checksum,stagedTables:Object.keys(summary).length,counts:summary,note:"Rows staged as JSONB. Typed domain import/cutover is intentionally not automatic."},null,2)+"\n");
} catch(error) { await client.query("ROLLBACK"); throw error; } finally { await client.end(); }
