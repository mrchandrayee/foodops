# IAPFSAI FoodOps

FoodOps is maintained as two independently installable applications inside one repository. The root npm manifest has been removed.

## Repository layout

- `frontend/`: Next.js 16 + React 19 application.
- `backend/`: TypeScript Vercel Node.js Functions and Neon/PostgreSQL services.
- `.github/workflows/ci.yml`: independent validation jobs and gated production deployments.
- `vercel.json`: repository-level Vercel defaults; the two Vercel projects use their own root directories and `backend/vercel.json`.

## Local development

Use Node.js 22+ and npm.

```bash
cd frontend && npm install && npm run dev
# In a second terminal:
cd backend && npm install && npm run dev
```

CI currently uses `npm install` inside each app because the repository did not yet contain committed per-app lockfiles. After creating and committing `frontend/package-lock.json` and `backend/package-lock.json`, switch those install steps to `npm ci` for reproducible builds.

## Vercel setup (two projects required)

Connect this same GitHub repository to two separate Vercel projects:

1. **FoodOps Frontend** — Root Directory `frontend`; Framework Preset Next.js; Production Branch `main`.
2. **FoodOps API** — Root Directory `backend`; Framework Preset Other; Production Branch `main`.

Enable Git deployments for both projects. Add these GitHub Actions repository/environment secrets for CI-driven production deployments:
- `VERCEL_TOKEN`
- `VERCEL_ORG_ID`
- `VERCEL_FRONTEND_PROJECT_ID`
- `VERCEL_BACKEND_PROJECT_ID`

Configure frontend Vercel environment variables:
- `NEXT_PUBLIC_API_BASE_URL` = the API project's production origin.
- `SESSION_SECRET` = random secret (required while existing SQLite-backed frontend auth remains).
- Existing `DATABASE_PATH` is local-only and must not be considered persistent storage on Vercel.

Configure backend Vercel environment variables:
- `DATABASE_URL` = Neon pooled PostgreSQL connection string.
- `SESSION_SECRET` = at least 32 random characters; coordinate with frontend auth during cutover.
- `FRONTEND_ORIGIN` = exact frontend production origin.
- `ALLOW_SIGNUPS` = explicit signup policy.

Set all secrets in Vercel Dashboard/GitHub Settings; never commit credentials. GitHub Actions deploys each app to production only after both build/test jobs pass on a push to `main`. Pull requests and non-main branches validate but do not deploy.

## Migration status and production warning

This split and deployment pipeline do not, by themselves, complete the SQLite-to-PostgreSQL migration. Existing frontend domain APIs and authentication still include SQLite dependencies. Vercel functions are stateless and local SQLite files are not durable shared storage. Do not use production traffic with the new PostgreSQL backend until the domain APIs, tenant authorization, database migration, staging reconciliation, backup/restore and end-to-end acceptance tests pass.

## Validation

```bash
(cd frontend && npm install && npm run typecheck && npm test && npm run build)
(cd backend && npm install && npm run typecheck && npm test --if-present && npm run build)
```
