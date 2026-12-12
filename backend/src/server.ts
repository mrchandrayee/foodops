import { createServer } from "node:http";

const port = Number(process.env.PORT || 4000);

const server = createServer((req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");

  if (url.pathname === "/api/health") {
    if (req.method === "OPTIONS") {
      res.statusCode = 204;
      res.end();
      return;
    }
    if (req.method !== "GET") {
      res.setHeader("Allow", "GET, OPTIONS");
      res.statusCode = 405;
      res.end(JSON.stringify({ error: "Method not allowed" }));
      return;
    }
    res.statusCode = 200;
    res.end(JSON.stringify({
      ok: true,
      service: "foodops-api",
      runtime: "nodejs",
      databaseConfigured: Boolean(process.env.DATABASE_URL),
    }));
    return;
  }

  res.statusCode = 404;
  res.end(JSON.stringify({ error: "Not found" }));
});

server.listen(port, () => {
  process.stdout.write(`FoodOps API listening on :${port}\\n`);
});
