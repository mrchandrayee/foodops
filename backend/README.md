# FoodOps Backend

TypeScript + Node.js API foundation for Vercel Node.js Functions.

## Local development

Use Node.js 22 or newer. From the repository root:

```bash
cd backend
npm install
npm run dev
```

The local development server listens on port 4000 and currently exposes `GET /api/health`. Vercel Function entry points live under `api/`.

## Environment

Copy `.env.example` to `.env`. Configure `DATABASE_URL` with a Neon PostgreSQL connection string. Use the pooled connection string for serverless runtime traffic.

## Current scope

This is the backend foundation, not yet the complete FoodOps domain API. Existing business handlers remain under `frontend/app/api` and still use the legacy SQLite implementation. Follow `../docs/MIGRATION_PLAN.md` before migrating individual domains. Do not route production traffic to this backend until authentication, tenant isolation, domain endpoints, migrations and integration tests are complete.
