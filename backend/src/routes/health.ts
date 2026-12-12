import type { VercelRequest, VercelResponse } from "@vercel/node";
import { sql } from "drizzle-orm";
import { getDb } from "../db/index.js";
import { setCors } from "../lib/http.js";

export default async function health(req: VercelRequest, res: VercelResponse) {
  setCors(req, res);
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET, OPTIONS");
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (!process.env.DATABASE_URL) {
    return res.status(503).json({
      ok: false,
      service: "foodops-api",
      runtime: "vercel-nodejs",
      database: "not_configured",
    });
  }

  try {
    await getDb().execute(sql`select 1 as health_check`);
    return res.status(200).json({
      ok: true,
      service: "foodops-api",
      runtime: "vercel-nodejs",
      database: "connected",
    });
  } catch {
    return res.status(503).json({
      ok: false,
      service: "foodops-api",
      runtime: "vercel-nodejs",
      database: "unavailable",
    });
  }
}
