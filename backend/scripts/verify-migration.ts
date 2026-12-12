import pg from "pg";
import { readFile } from "node:fs/promises";
const input = process.env.SQLITE_EXPORT_FILE || process.argv[2];
const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!input || !url) throw new Error("Set SQLITE_EXPORT_FILE and DIRECT_URL/DATABASE_URL.");
const source = JSON.parse(await readFile(input,"utf8")) as {tables:Record<string, unknown[]>};
const client = new pg.Client({connectionString:url,application_name:"foodops-migration-verifier"});
await client.connect();
try {
  const differences: {table:string;source:number;staged:number}[]=[];
  for (const [table, rows] of Object.entries(source.tables)) {
    const result=await client.query("SELECT count(*)::int AS count FROM foodops_legacy_import_rows WHERE source_table=$1",[table]);
    const staged=Number(result.rows[0]?.count ?? 0);
    if(staged!==rows.length) differences.push({table,source:rows.length,staged});
  }
  const report={tables:Object.keys(source.tables).length,matched:Object.keys(source.tables).length-differences.length,differences,verified:differences.length===0,scope:"JSONB staging row counts only; typed relational and financial reconciliation remains pending."};
  process.stdout.write(JSON.stringify(report,null,2)+"\n");
  if(differences.length) process.exitCode=1;
} finally {await client.end();}
