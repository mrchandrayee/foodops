import { createServer } from "node:http";
import { getPool } from "./db/index.js";

const port = Number(process.env.PORT || 4000);

const server = createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  const origin = req.headers.origin;
  const allowedOrigin = process.env.FRONTEND_ORIGIN;
  if (origin && allowedOrigin && origin === allowedOrigin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (url.pathname === "/api/health") {
    if (req.method !== "GET") {
      res.setHeader("Allow", "GET, OPTIONS");
      res.statusCode = 405;
      res.end(JSON.stringify({ error: "Method not allowed" }));
      return;
    }
    if (!process.env.DATABASE_URL) {
      res.statusCode = 503;
      res.end(JSON.stringify({ ok: false, service: "foodops-api", database: "not_configured" }));
      return;
    }
    try {
      const result = await getPool().query("SELECT 1 AS healthy");
      if (result.rows[0]?.healthy !== 1) throw new Error("Database health check failed.");
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, service: "foodops-api", runtime: "nodejs", database: "connected" }));
    } catch {
      res.statusCode = 503;
      res.end(JSON.stringify({ ok: false, service: "foodops-api", database: "unavailable" }));
    }
    return;
  }

  res.statusCode = 404;
  res.end(JSON.stringify({ error: "Not found" }));
});

server.listen(port, () => {
  process.stdout.write(`FoodOps API listening on :${port}\n`);
});
