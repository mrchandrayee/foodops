# IAPFSAI FoodOps

FoodOps is a two-application monorepo. The repository root contains no npm manifest; each deployable application owns its dependencies and lockfile.

## Structure

- `frontend/`: Next.js 16 + React 19 application (Vercel project root: `frontend`).
- `backend/`: TypeScript Vercel Node.js Functions and Neon/PostgreSQL services (Vercel project root: `backend`).
- `.github/workflows/ci.yml`: independent frontend/backend CI and gated production deployment.

## Local development

Use Node.js 22+ and npm.

```bash
cd frontend && npm ci && npm run dev
# separate terminal
cd backend && npm ci && npm run dev
```

## Vercel setup (two projects required)

Connect this same GitHub repository to two Vercel projects:

1. **FoodOps Frontend**: Root Directory = `frontend`; Framework = Next.js; Production Branch = `main`.
2. **FoodOps API**: Root Directory = `backend`; Framework = Other; Production Branch = `main`.

Enable each project for Git deployments. For CI-driven deployment also configure GitHub Actions secrets:
- `VERCEL_TOKEN`
- `VERCEL_ORG_ID`
- `VERCEL_FRONTEND_PROJECT_ID`
- `VERCEL_BACKEND_PROJECT_ID`

Frontend environment (Vercel frontend project):
- `NEXT_PUBLIC_API_BASE_URL` = API project's production origin.
- `SESSION_SECRET` only while legacy SQLite auth remains in the frontend; use the same randomly generated value across services during auth transition.
- `DATABASE_PATH` is not a suitable persistent Vercel production database. Move all legacy SQLite consumers to PostgreSQL before production cutover.

Backend environment (Vercel API project):
- `DATABASE_URL` = Neon pooled PostgreSQL connection string.
- `SESSION_SECRET` = at least 32 random characters; match frontend during the transition.
- `FRONTEND_ORIGIN` = exact frontend production origin.
- `ALLOW_SIGNUPS` = explicit true/false policy.

Set environment variables in Vercel Dashboard, never commit secrets. Configure both projects to deploy from `main`. GitHub Actions validates both apps first, then deploys each project only on successful pushes to `main`.

## Current migration warning

This wiring establishes independently installable/buildable apps and gated deployments; it does not automatically migrate SQLite data or make every business route PostgreSQL-backed. The legacy frontend still contains SQLite-backed routes/auth. Do not direct live traffic to a backend cutover until all operational domains have been migrated, Neon staging reconciliation and rollback have passed. Vercel functions are stateless: local SQLite files are not durable shared production storage.

## Commands

```bash
(cd frontend && npm ci && npm run typecheck && npm test && npm run build)
(cd backend && npm ci && npm run typecheck && npm test && npm run build)
```
