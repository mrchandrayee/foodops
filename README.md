# IAPFSAI FoodOps

Monorepo layout:
- `frontend/`: Next.js App Router application. Existing UI, catalogue, business engines, tests and SQLite-backed route handlers are preserved.
- `backend/`: independent TypeScript Node.js API project with a Vercel Functions health endpoint at `/api/health`.

## Local development
Frontend:
```bash
cd frontend && cp .env.example .env.local && npm install && npm run dev
```
Backend in another terminal:
```bash
cd backend && cp .env.example .env && npm install && npm run dev
```
The backend package currently exposes a Vercel Node.js health function; domain routes and PostgreSQL/Drizzle persistence are not yet migrated. Existing frontend route handlers continue to use SQLite and should only be used as a local compatibility mode.

## Vercel projects
Create two projects from this Git repository:
1. FoodOps Frontend — Root Directory `frontend`, Next.js preset.
2. FoodOps API — Root Directory `backend`, Other preset; Vercel serves files in `backend/api` as Node.js Functions.

Configure API environment variables: `DATABASE_URL`, `SESSION_SECRET` (32+ random characters), `ALLOW_SIGNUPS`, `FRONTEND_ORIGIN`. Configure frontend `NEXT_PUBLIC_API_BASE_URL` to the API origin after the frontend API client is switched to backend routes.

## Production readiness boundary
This is a structural refactor, not the completed runtime migration. Do not cut traffic over until every auth and domain endpoint has been ported to async PostgreSQL/Drizzle repositories, tenant and outlet scoping is tested, SQLite data has been exported/imported/reconciled, CORS/CSRF protection and rate limits are in place, and both apps pass build/type/integration/smoke tests. No migrations execute inside Vercel Functions.
