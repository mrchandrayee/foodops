import Database from "better-sqlite3";
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const sourcePath = process.env.DATABASE_PATH || process.argv[2];
if (!sourcePath) throw new Error("Usage: DATABASE_PATH=/path/to/foodops.sqlite npm run db:export");
const absolute = path.resolve(sourcePath);
const db = new Database(absolute, { readonly: true, fileMustExist: true });
try {
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all() as {name:string}[];
  const exported: Record<string, unknown[]> = {};
  const primaryKeys: Record<string, string[]> = {};
  const columns: Record<string, {name:string;type:string;notnull:number;pk:number}[]> = {};
  const counts: Record<string, number> = {};
  for (const {name} of tables) {
    const quoted = name.replaceAll('"','""');
    const info = db.prepare(`PRAGMA table_info("${quoted}")`).all() as {name:string;type:string;notnull:number;pk:number}[];
    const rows = db.prepare(`SELECT * FROM "${quoted}"`).all() as Record<string, unknown>[];
    exported[name] = rows;
    columns[name] = info.map(({name,type,notnull,pk}) => ({name,type,notnull,pk}));
    primaryKeys[name] = info.filter(x => x.pk > 0).sort((a,b) => a.pk-b.pk).map(x => x.name);
    counts[name] = rows.length;
  }
  const payload = { format: "foodops-sqlite-export-v2", source: absolute, exportedAt: new Date().toISOString(), primaryKeys, columns, tables: exported };
  const json = JSON.stringify(payload, (_key, value) => typeof value === "bigint" ? value.toString() : value, 2);
  const outDir = path.resolve(process.env.EXPORT_DIR || "./artifacts/sqlite-export");
  await mkdir(outDir, { recursive: true });
  await writeFile(path.join(outDir, "foodops-export.json"), json, { flag: "wx" });
  const report = { source: absolute, exportedAt: payload.exportedAt, tableCount: tables.length, counts, primaryKeys, sha256: createHash("sha256").update(json).digest("hex") };
  await writeFile(path.join(outDir, "report.json"), JSON.stringify(report, null, 2) + "\n", { flag: "wx" });
  process.stdout.write(JSON.stringify(report, null, 2) + "\n");
} finally { db.close(); }
