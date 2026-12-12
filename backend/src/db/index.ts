import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { schema } from "./schema.js";

function createDatabase(connectionString: string) {
  const client = neon(connectionString);
  return drizzle({ client, schema });
}

type FoodOpsDatabase = ReturnType<typeof createDatabase>;
let database: FoodOpsDatabase | undefined;

export function getDb(): FoodOpsDatabase {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured.");
  }
  if (!database) database = createDatabase(connectionString);
  return database;
}
