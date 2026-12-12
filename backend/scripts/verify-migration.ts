import pg from "pg";
import { readFile } from "node:fs/promises";

const input = process.env.SQLITE_EXPORT_FILE || process.argv[2];
const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!input || !url) throw new Error("Set SQLITE_EXPORT_FILE and DIRECT_URL/DATABASE_URL.");
const source = JSON.parse(await readFile(input, "utf8")) as {
  format: string;
  tables: Record<string, unknown[]>;
  primaryKeys: Record<string, string[]>;
};
if (source.format !== "foodops-sqlite-export-v3") throw new Error("Expected a v3 export with column, key and index metadata.");
const client = new pg.Client({ connectionString: url, application_name: "foodops-migration-verifier" });
await client.connect();
try {
  const stagedDifferences: {table:string;source:number;staged:number}[] = [];
  const stagedContentDifferences: {table:string;mismatchedRows:number}[] = [];
  const typedDifferences: {table:string;source:number;target:number}[] = [];
  for (const [table, rows] of Object.entries(source.tables)) {
    const staged = await client.query(
      "SELECT count(*)::int AS count FROM foodops_legacy_import_rows WHERE source_table=$1", [table],
    );
    const stagedCount = Number(staged.rows[0]?.count ?? 0);
    if (stagedCount !== rows.length) stagedDifferences.push({table,source:rows.length,staged:stagedCount});
    const primaryKey=source.primaryKeys[table]??[];
    let mismatchedRows=0;
    for(let offset=0;offset<rows.length;offset+=250){
      const batch=rows.slice(offset,offset+250).map((row,index)=>{
        const keyValues=primaryKey.map(column=>(row as Record<string,unknown>)[column]);
        const sourceId=primaryKey.length===1?String(keyValues[0]):primaryKey.length?JSON.stringify(keyValues):String(offset+index+1);
        return {source_id:sourceId,payload:row};
      });
      const equality=await client.query(
        `SELECT count(*) FILTER (WHERE target.payload IS DISTINCT FROM incoming.payload)::int AS mismatches
         FROM jsonb_to_recordset($2::jsonb) AS incoming(source_id text,payload jsonb)
         LEFT JOIN foodops_legacy_import_rows target
           ON target.source_table=$1 AND target.source_id=incoming.source_id`,
        [table,JSON.stringify(batch)],
      );
      mismatchedRows+=Number(equality.rows[0]?.mismatches??0);
    }
    if(mismatchedRows)stagedContentDifferences.push({table,mismatchedRows});

    const targetName = `foodops_legacy_${table}`;
    if (!/^[a-z_][a-z0-9_]*$/.test(targetName) || targetName.length > 63) {
      typedDifferences.push({table,source:rows.length,target:-1});
      continue;
    }
    try {
      const typed = await client.query(`SELECT count(*)::int AS count FROM "${targetName}"`);
      const targetCount = Number(typed.rows[0]?.count ?? 0);
      if (targetCount !== rows.length) typedDifferences.push({table,source:rows.length,target:targetCount});
    } catch {
      typedDifferences.push({table,source:rows.length,target:-1});
    }
  }
  const relational: Record<string,{source:number;target:number;matched:boolean}> = {};
  for (const table of ["users","organizations","organization_members","outlets","outlet_members","records","workspace_audit_logs","workspace_invitations"]) {
    if (!Object.hasOwn(source.tables,table)) continue;
    const target = await client.query(`SELECT count(*)::int AS count FROM "${table}"`);
    const sourceCount=source.tables[table].length,targetCount=Number(target.rows[0]?.count??0);
    relational[table]={source:sourceCount,target:targetCount,matched:sourceCount===targetCount};
  }
  const relationalDifferences=Object.entries(relational).filter(([,value])=>!value.matched);
  const report={
    sourceTables:Object.keys(source.tables).length,
    stagedMatched:Object.keys(source.tables).length-stagedDifferences.length,
    stagedDifferences,
    stagedContentDifferences,
    typedTablesMatched:Object.keys(source.tables).length-typedDifferences.length,
    typedDifferences,
    relationalCore:relational,
    relationalDifferences,
    verified:stagedDifferences.length===0&&stagedContentDifferences.length===0&&typedDifferences.length===0&&relationalDifferences.length===0,
    scope:"Exact JSONB row counts and payload equality, typed-shadow row counts plus selected normalized-core counts. Still run foreign-key/tenant ownership and financial-total reconciliation, application integration tests and cutover rehearsal.",
  };
  process.stdout.write(JSON.stringify(report,null,2)+"\n");
  if(!report.verified)process.exitCode=1;
} finally {
  await client.end();
}
