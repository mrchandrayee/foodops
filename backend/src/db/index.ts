import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { schema } from "./schema.js";
import { env } from "../lib/env.js";

let pool: Pool | undefined;
let database: ReturnType<typeof drizzle> | undefined;

export function getPool(): Pool {
  const connectionString = env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not configured.");
  if (!pool) {
    const requestedMax = Number(process.env.DB_POOL_MAX || 2);
    const max = Number.isInteger(requestedMax) && requestedMax > 0 && requestedMax <= 10 ? requestedMax : 2;
    pool = new Pool({
      connectionString,
      max,
      idleTimeoutMillis: 5_000,
      connectionTimeoutMillis: 8_000,
      allowExitOnIdle: true,
      application_name: "foodops-api",
    });
    pool.on("error", (error) => {
      // Do not log connection strings, query parameters, or credentials.
      process.stderr.write(`FoodOps PostgreSQL pool error: ${error.message}\n`);
    });
  }
  return pool;
}

export function getDb() {
  if (!database) database = drizzle(getPool(), { schema });
  return database;
}
