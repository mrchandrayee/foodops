import "server-only";
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
const dbPath=process.env.DATABASE_PATH||"./data/foodops.sqlite";
const absolute=path.resolve(dbPath);
fs.mkdirSync(path.dirname(absolute),{recursive:true});
const globalForDb=globalThis as unknown as {foodopsDb?:Database.Database};
export const db=globalForDb.foodopsDb??new Database(absolute);
if(process.env.NODE_ENV!=="production")globalForDb.foodopsDb=db;
db.pragma("journal_mode = WAL"); db.pragma("foreign_keys = ON"); db.pragma("busy_timeout = 5000");
db.exec(`
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,name TEXT NOT NULL,email TEXT NOT NULL UNIQUE COLLATE NOCASE,password_hash TEXT NOT NULL,role TEXT NOT NULL DEFAULT 'member',created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,disabled INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,expires_at INTEGER NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,tool_id TEXT NOT NULL,module_id INTEGER NOT NULL,title TEXT NOT NULL,payload TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS records_user_tool_idx ON records(user_id,tool_id);
CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);
`);