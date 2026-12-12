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
if (source.format !== "foodops-sqlite-export-v2") throw new Error("Expected a v2 export with primary-key metadata.");
const client = new pg.Client({ connectionString: url, application_name: "foodops-migration-verifier" });
await client.connect();
try {
  const differences: { table: string; source: number; staged: number }[] = [];
  for (const [table, rows] of Object.entries(source.tables)) {
    const result = await client.query(
      "SELECT count(*)::int AS count FROM foodops_legacy_import_rows WHERE source_table=$1", [table],
    );
    const staged = Number(result.rows[0]?.count ?? 0);
    if (staged !== rows.length) differences.push({ table, source: rows.length, staged });
  }
  const relational: Record<string, { source: number; target: number; matched: boolean }> = {};
  for (const table of ["users", "organizations", "organization_members", "outlets", "outlet_members", "sessions", "records", "workspace_audit_logs", "workspace_invitations"]) {
    if (!Object.hasOwn(source.tables, table)) continue;
    const target = await client.query(`SELECT count(*)::int AS count FROM "${table}"`);
    const sourceCount = source.tables[table].length;
    const targetCount = Number(target.rows[0]?.count ?? 0);
    relational[table] = { source: sourceCount, target: targetCount, matched: sourceCount === targetCount };
  }
  const relationalDifferences = Object.entries(relational).filter(([, value]) => !value.matched);
  const report = {
    sourceTables: Object.keys(source.tables).length,
    stagedMatched: Object.keys(source.tables).length - differences.length,
    stagedDifferences: differences,
    relationalCore: relational,
    relationalDifferences,
    verified: differences.length === 0 && relationalDifferences.length === 0,
    scope: "Exact staged row counts plus selected core relational row counts. This does not replace foreign-key, tenant ownership, financial-total or application-level reconciliation.",
  };
  process.stdout.write(JSON.stringify(report, null, 2) + "\n");
  if (!report.verified) process.exitCode = 1;
} finally {
  await client.end();
}
