import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import pg from "pg";

type Column = { name: string; type: string; notnull: number; pk: number; defaultValue: string | null };
type ExportFile = {
  format: string;
  primaryKeys: Record<string, string[]>;
  columns: Record<string, Column[]>;
  uniqueIndexes: Record<string, string[][]>;
  foreignKeys: Record<string, {from:string;table:string;to:string;onUpdate:string;onDelete:string}[]>;
  tables: Record<string, Record<string, unknown>[]>;
};
const inputPath = process.env.SQLITE_EXPORT_FILE || process.argv[2];
const databaseUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!inputPath || !databaseUrl) throw new Error("Set SQLITE_EXPORT_FILE and DIRECT_URL (or DATABASE_URL) before import.");
const raw = await readFile(inputPath, "utf8");
const checksum = createHash("sha256").update(raw).digest("hex");
const parsed = JSON.parse(raw) as ExportFile;
if (parsed.format !== "foodops-sqlite-export-v3" || !parsed.tables || !parsed.columns || !parsed.primaryKeys) {
  throw new Error("Unsupported export format. Re-create the export with npm run db:export.");
}
const ident = (value: string) => {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(value)) throw new Error(`Unsafe SQLite identifier: ${value}`);
  return `"${value.replaceAll('"','""')}"`;
};
const pgType = (type: string) => {
  const value = type.toUpperCase();
  if (value.includes("INT")) return "bigint";
  if (value.includes("CHAR") || value.includes("CLOB") || value.includes("TEXT")) return "text";
  if (value.includes("BLOB")) return "bytea";
  if (value.includes("REAL") || value.includes("FLOA") || value.includes("DOUB")) return "double precision";
  if (value.includes("NUMERIC") || value.includes("DECIMAL")) return "numeric";
  if (value.includes("BOOL")) return "boolean";
  return "text";
};
const indexName = (prefix: string, table: string, columns: string[]) =>
  `${prefix}_${createHash("sha1").update(table + ":" + columns.join(",")).digest("hex").slice(0, 24)}`;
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
  await client.query(`CREATE TABLE IF NOT EXISTS foodops_migration_table_metadata (
    source_table text PRIMARY KEY, columns_json jsonb NOT NULL, primary_key_json jsonb NOT NULL,
    unique_indexes_json jsonb NOT NULL, foreign_keys_json jsonb NOT NULL,
    imported_rows bigint NOT NULL DEFAULT 0, updated_at timestamptz NOT NULL DEFAULT now()
  )`);

  const summary: Record<string, number> = {};
  for (const [table, rows] of Object.entries(parsed.tables)) {
    const sourceColumns = parsed.columns[table] ?? [];
    if (!sourceColumns.length) throw new Error(`Table ${table} has no column metadata.`);
    const pk = parsed.primaryKeys[table] ?? [];
    const columnNames = sourceColumns.map(c => c.name);
    const legacyTable = `foodops_legacy_${table}`;
    if (legacyTable.length > 63) throw new Error(`Legacy table name exceeds PostgreSQL identifier limit: ${table}`);
    const definitions = sourceColumns.map(column =>
      `${ident(column.name)} ${pgType(column.type)}${column.notnull || column.pk ? " NOT NULL" : ""}`,
    );
    if (pk.length) definitions.push(`PRIMARY KEY (${pk.map(ident).join(",")})`);
    else definitions.push('"__source_row_id" bigint NOT NULL PRIMARY KEY');
    await client.query(`CREATE TABLE IF NOT EXISTS ${ident(legacyTable)} (${definitions.join(",")})`);

    const uniqueIndexes = parsed.uniqueIndexes[table] ?? [];
    for (const columns of uniqueIndexes) {
      if (columns.some(c => !columnNames.includes(c))) throw new Error(`Invalid unique index metadata for ${table}`);
      await client.query(`CREATE UNIQUE INDEX IF NOT EXISTS ${ident(indexName("foodops_lu",table,columns))} ON ${ident(legacyTable)} (${columns.map(ident).join(",")})`);
    }
    const tenantColumns = ["organization_id","outlet_id","user_id"].filter(c => columnNames.includes(c));
    if (tenantColumns.length) {
      await client.query(`CREATE INDEX IF NOT EXISTS ${ident(indexName("foodops_lt",table,tenantColumns))} ON ${ident(legacyTable)} (${tenantColumns.map(ident).join(",")})`);
    }

    const insertColumns = pk.length ? columnNames : [...columnNames,"__source_row_id"];
    const batchSize = Math.max(1, Math.min(400, Math.floor(60000 / insertColumns.length)));
    for (let offset=0; offset<rows.length; offset+=batchSize) {
      const batch = rows.slice(offset,offset+batchSize);
      const values: unknown[] = [];
      const tuples = batch.map((row,rowIndex) => {
        const current = sourceColumns.map(column => {
          const value = row[column.name];
          if (pgType(column.type)==="bytea" && value && typeof value==="object" && "data" in value && Array.isArray((value as {data:unknown[]}).data)) {
            return Buffer.from((value as {data:number[]}).data);
          }
          return value ?? null;
        });
        if (!pk.length) current.push(offset+rowIndex+1);
        const start=values.length;
        values.push(...current);
        return `(${current.map((_,i)=>"$"+(start+i+1)).join(",")})`;
      });
      if (batch.length) {
        await client.query(
          `INSERT INTO ${ident(legacyTable)} (${insertColumns.map(ident).join(",")}) VALUES ${tuples.join(",")} ON CONFLICT DO NOTHING`,
          values,
        );
      }
    }

    const legacyRows = await client.query(`SELECT count(*)::bigint AS count FROM ${ident(legacyTable)}`);
    const imported = Number(legacyRows.rows[0]?.count ?? 0);
    if (imported !== rows.length) throw new Error(`Typed staging count mismatch for ${table}: source=${rows.length}, target=${imported}`);
    summary[table] = imported;
    await client.query(
      `INSERT INTO foodops_migration_table_metadata(source_table,columns_json,primary_key_json,unique_indexes_json,foreign_keys_json,imported_rows)
       VALUES($1,$2::jsonb,$3::jsonb,$4::jsonb,$5::jsonb,$6)
       ON CONFLICT(source_table) DO UPDATE SET columns_json=EXCLUDED.columns_json,primary_key_json=EXCLUDED.primary_key_json,
       unique_indexes_json=EXCLUDED.unique_indexes_json,foreign_keys_json=EXCLUDED.foreign_keys_json,imported_rows=EXCLUDED.imported_rows,updated_at=now()`,
      [table,JSON.stringify(sourceColumns),JSON.stringify(pk),JSON.stringify(uniqueIndexes),JSON.stringify(parsed.foreignKeys[table] ?? []),imported],
    );

    for(let offset=0;offset<rows.length;offset+=250){
      const batch=rows.slice(offset,offset+250).map((row,index)=>{
        const keyValues=pk.map(column=>row[column]);
        if(pk.length&&keyValues.some(value=>value===null||value===undefined))throw new Error(`Table ${table} contains a null primary-key value.`);
        const sourceId=pk.length===1?String(keyValues[0]):pk.length?JSON.stringify(keyValues):String(offset+index+1);
        return {source_id:sourceId,organization_id:row.organization_id??null,outlet_id:row.outlet_id??null,user_id:row.user_id??null,payload:row};
      });
      await client.query(
        `INSERT INTO foodops_legacy_import_rows(source_table,source_id,organization_id,outlet_id,user_id,payload)
         SELECT $1,incoming.source_id,incoming.organization_id,incoming.outlet_id,incoming.user_id,incoming.payload
         FROM jsonb_to_recordset($2::jsonb) AS incoming(source_id text,organization_id text,outlet_id text,user_id text,payload jsonb)
         ON CONFLICT(source_table,source_id) DO NOTHING`,
        [table,JSON.stringify(batch)],
      );
    }
  }

  // Materialize identity and workspace data into normalized PostgreSQL tables.
  const has = (name: string) => Object.hasOwn(parsed.tables, name);
  if (has("users")) {
    await client.query(`INSERT INTO users(id,name,email,password_hash,role,disabled,created_at)
      SELECT payload->>'id',payload->>'name',lower(payload->>'email'),payload->>'password_hash',
        COALESCE(payload->>'role','member'),(payload->>'disabled' IN ('1','true')),
        COALESCE(NULLIF(payload->>'created_at','')::timestamptz,now())
      FROM foodops_legacy_import_rows WHERE source_table='users' ON CONFLICT(id) DO NOTHING`);
  }
  if (has("organizations")) {
    await client.query(`INSERT INTO organizations(id,name,slug,owner_user_id,created_at)
      SELECT payload->>'id',payload->>'name',payload->>'slug',payload->>'owner_user_id',
        COALESCE(NULLIF(payload->>'created_at','')::timestamptz,now())
      FROM foodops_legacy_import_rows WHERE source_table='organizations' ON CONFLICT(id) DO NOTHING`);
  }
  if (has("organization_members")) {
    await client.query(`INSERT INTO organization_members(id,organization_id,user_id,role,status,permissions_json,joined_at)
      SELECT payload->>'id',payload->>'organization_id',payload->>'user_id',payload->>'role',
        COALESCE(payload->>'status','active'),
        CASE WHEN jsonb_typeof(payload->'permissions_json')='object' THEN payload->'permissions_json'
          WHEN COALESCE(payload->>'permissions_json','')='' THEN '{}'::jsonb
          ELSE (payload->>'permissions_json')::jsonb END,
        COALESCE(NULLIF(payload->>'joined_at','')::timestamptz,now())
      FROM foodops_legacy_import_rows WHERE source_table='organization_members' ON CONFLICT(id) DO NOTHING`);
  }
  if (has("outlets")) {
    await client.query(`INSERT INTO outlets(id,organization_id,name,code,address,city,state,pincode,status,created_at)
      SELECT payload->>'id',payload->>'organization_id',payload->>'name',payload->>'code',
        payload->>'address',payload->>'city',payload->>'state',payload->>'pincode',
        COALESCE(payload->>'status','active'),COALESCE(NULLIF(payload->>'created_at','')::timestamptz,now())
      FROM foodops_legacy_import_rows WHERE source_table='outlets' ON CONFLICT(id) DO NOTHING`);
  }
  if (has("outlet_members")) {
    await client.query(`INSERT INTO outlet_members(outlet_id,member_id)
      SELECT payload->>'outlet_id',payload->>'member_id' FROM foodops_legacy_import_rows
      WHERE source_table='outlet_members' ON CONFLICT(outlet_id,member_id) DO NOTHING`);
  }
  // Legacy sessions did not persist organization/outlet context in SQLite.
  // They are intentionally not copied into live sessions: all users must sign
  // in again after cutover rather than receive a guessed workspace context.
  if (has("records")) {
    await client.query(`INSERT INTO records(id,organization_id,outlet_id,user_id,tool_id,module_id,title,payload,created_at,updated_at)
      SELECT p.payload->>'id',m.organization_id,o.id,p.payload->>'user_id',p.payload->>'tool_id',
        COALESCE((p.payload->>'module_id')::integer,0),COALESCE(p.payload->>'title','Untitled'),
        CASE WHEN COALESCE(p.payload->>'payload','')='' THEN '{}'::jsonb ELSE (p.payload->>'payload')::jsonb END,
        COALESCE(NULLIF(p.payload->>'created_at','')::timestamptz,now()),
        COALESCE(NULLIF(p.payload->>'updated_at','')::timestamptz,now())
      FROM foodops_legacy_import_rows p
      JOIN outlets o ON o.id=p.payload->>'outlet_id' AND o.status='active'
      JOIN organization_members m ON m.organization_id=o.organization_id AND m.user_id=p.payload->>'user_id' AND m.status='active'
      WHERE p.source_table='records' ON CONFLICT(id) DO NOTHING`);
  }
  if (has("workspace_audit_logs")) {
    await client.query(`INSERT INTO workspace_audit_logs(id,organization_id,actor_user_id,action,resource_type,resource_id,metadata_json,created_at)
      SELECT payload->>'id',payload->>'organization_id',payload->>'actor_user_id',payload->>'action',
        payload->>'resource_type',payload->>'resource_id',
        CASE WHEN jsonb_typeof(payload->'metadata_json')='object' THEN payload->'metadata_json'
          WHEN COALESCE(payload->>'metadata_json','')='' THEN '{}'::jsonb ELSE (payload->>'metadata_json')::jsonb END,
        COALESCE(NULLIF(payload->>'created_at','')::timestamptz,now())
      FROM foodops_legacy_import_rows WHERE source_table='workspace_audit_logs' ON CONFLICT(id) DO NOTHING`);
  }
  if (has("workspace_invitations")) {
    await client.query(`INSERT INTO workspace_invitations(id,organization_id,email,role,token_hash,invited_by,expires_at,accepted_at,created_at)
      SELECT payload->>'id',payload->>'organization_id',lower(payload->>'email'),payload->>'role',
        payload->>'token_hash',payload->>'invited_by',
        CASE WHEN payload->>'expires_at' ~ '^[0-9]+$' THEN to_timestamp((payload->>'expires_at')::double precision)
          ELSE (payload->>'expires_at')::timestamptz END,
        NULLIF(payload->>'accepted_at','')::timestamptz,
        COALESCE(NULLIF(payload->>'created_at','')::timestamptz,now())
      FROM foodops_legacy_import_rows WHERE source_table='workspace_invitations' ON CONFLICT(id) DO NOTHING`);
  }

  await client.query(
    "INSERT INTO foodops_migration_ledger(migration_key,source_table_count,source_tables) VALUES($1,$2,$3::jsonb) ON CONFLICT(migration_key) DO NOTHING",
    [checksum,Object.keys(summary).length,JSON.stringify(summary)],
  );
  await client.query("COMMIT");
  process.stdout.write(JSON.stringify({
    checksum, typedStagingTables:Object.keys(summary).length, counts:summary,
    normalizedCoreTables:["users","organizations","organization_members","outlets","outlet_members","records","workspace_audit_logs","workspace_invitations"].filter(has),
    sessionsPolicy:"Legacy sessions are not restored because SQLite did not bind them to a workspace/outlet. Users sign in again after cutover.",
    note:"Every SQLite table is copied into a typed PostgreSQL shadow table and immutable JSONB staging. Identity/workspace rows are also normalized. Review FK metadata and run application/financial reconciliation before cutover.",
  },null,2)+"\n");
} catch(error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  await client.end();
}
