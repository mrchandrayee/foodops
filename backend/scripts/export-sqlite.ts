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
  const counts: Record<string, number> = {};
  for (const {name} of tables) {
    const rows = db.prepare(`SELECT * FROM "${name.replaceAll('"','""')}"`).all() as Record<string, unknown>[];
    exported[name] = rows;
    counts[name] = rows.length;
  }
  const payload = { format: "foodops-sqlite-export-v1", source: absolute, exportedAt: new Date().toISOString(), tables: exported };
  const json = JSON.stringify(payload, (_key, value) => typeof value === "bigint" ? value.toString() : value, 2);
  const outDir = path.resolve(process.env.EXPORT_DIR || "./artifacts/sqlite-export");
  await mkdir(outDir, { recursive: true });
  await writeFile(path.join(outDir, "foodops-export.json"), json, { flag: "wx" });
  const report = { source: absolute, exportedAt: payload.exportedAt, tableCount: tables.length, counts, sha256: createHash("sha256").update(json).digest("hex") };
  await writeFile(path.join(outDir, "report.json"), JSON.stringify(report, null, 2) + "\n", { flag: "wx" });
  process.stdout.write(JSON.stringify(report, null, 2) + "\n");
} finally { db.close(); }
