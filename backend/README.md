# FoodOps Backend

TypeScript + Node.js API intended for Vercel Node.js Functions.

## Local development

From the repository root, install workspace dependencies with `npm install`. Then run:

```bash
npm run dev:backend
```

The local development server currently exposes `GET /api/health` on port 4000. Vercel Functions are defined under `api/`.

## Environment

Copy `.env.example` to `.env`. Configure `DATABASE_URL` with a Neon PostgreSQL connection string. Use the pooled connection string for serverless runtime traffic.

## Current scope

This is the backend foundation, not yet the complete FoodOps domain API. The existing business handlers remain under `frontend/app/api` and still use the legacy SQLite implementation. Follow `../docs/MIGRATION_PLAN.md` before migrating individual domains. Do not expose this backend as the production API until auth, tenant isolation, domain endpoints, migrations and integration tests are complete.
