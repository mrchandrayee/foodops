# IAPFSAI FoodOps

FoodOps is a two-application TypeScript monorepo. The root npm manifest is intentionally absent; each application is independently installable and deployable.

## Repository layout

- `frontend/`: Next.js App Router, React UI, catalogue workspaces, domain engines and current legacy API routes.
- `backend/`: Node.js + TypeScript Vercel Functions, Neon PostgreSQL and Drizzle foundation.
- `.github/workflows/ci.yml`: independent frontend/backend validation and gated Vercel deployments.
- `docs/`: architecture, 324-tool completion matrix and migration guidance.

## Local development

Use Node.js 22 or newer and npm. Install and run each app in a separate terminal:

```bash
cd frontend && npm install && npm run dev
```

```bash
cd backend && npm install && npm run dev
```

Frontend runs on port 3000; the local backend server listens on port 4000.

## Vercel deployment

Connect the same GitHub repository to two separate Vercel projects:

1. **FoodOps Frontend** — Root Directory `frontend`; Framework Preset Next.js; Production Branch `main`.
2. **FoodOps API** — Root Directory `backend`; Framework Preset Other; Production Branch `main`.

Do not set the repository root as either project's root. The conflicting root-level Vercel config is intentionally absent. Configure each Vercel project independently.

For GitHub Actions production deployment, configure:
- `VERCEL_TOKEN`
- `VERCEL_ORG_ID`
- `VERCEL_FRONTEND_PROJECT_ID`
- `VERCEL_BACKEND_PROJECT_ID`

Frontend environment:
- `NEXT_PUBLIC_API_BASE_URL`: backend production origin.
- `SESSION_SECRET`: random secret of at least 32 characters while legacy frontend authentication remains active.
- `DATABASE_PATH`: local development only; Vercel function filesystems are not durable storage.

Backend environment:
- `DATABASE_URL`: Neon pooled PostgreSQL connection string.
- `SESSION_SECRET`: random secret of at least 32 characters.
- `FRONTEND_ORIGIN`: exact frontend production origin.
- `ALLOW_SIGNUPS`: explicit signup policy.

Never commit credentials. Pull requests and feature branches validate but do not deploy. Pushes to `main` deploy both apps only after both validation jobs pass. CI currently installs each app with `npm install`; per-app lockfiles and `npm ci` remain a reproducibility task.

## 324-tool implementation status

The current completion branch maps all 324 catalogue entries across 29 modules to a module workflow, with named test references. Latest recorded successful validation: 430 frontend unit tests passed, frontend typecheck and production build passed, backend typecheck/tests/build passed. See `docs/FOODOPS_COMPLETION_MATRIX.md` and the current PR checks for evidence.

A passing static coverage audit and unit suite are not equivalent to full production acceptance. End-to-end workflows, tenant/outlet authorization integration tests, data persistence verification, and staging acceptance remain required.

## Production migration warning

Existing frontend domain API routes and authentication still depend on SQLite. The backend contains the Neon/Drizzle foundation and initial auth/workspace/records functions, but all domain APIs have not yet been migrated. Do not use SQLite as durable production storage on Vercel. Do not switch production traffic until PostgreSQL migrations, data import/reconciliation, backup/restore, tenant isolation and end-to-end acceptance pass.

## Validation

```bash
(cd frontend && npm install && npm run typecheck && npm run audit:catalog && npm test && npm run build)
(cd backend && npm install && npm run typecheck && npm test --if-present && npm run build)
```
