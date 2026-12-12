# IAPFSAI FoodOps

FoodOps is a two-application TypeScript monorepo. The root npm manifest is intentionally absent; each application is independently installable and deployable.

## Repository layout

- `frontend/`: Next.js App Router application, React UI, legacy API routes and existing business tools.
- `backend/`: Node.js + TypeScript Vercel Functions, Neon PostgreSQL and Drizzle foundation.
- `.github/workflows/ci.yml`: independent frontend/backend validation and gated Vercel deployments.
- `docs/`: architecture and migration guidance.

## Local development

Use Node.js 22 or newer and npm. Install and run each app in a separate terminal:

```bash
cd frontend
npm install
npm run dev
```

```bash
cd backend
npm install
npm run dev
```

The frontend runs on port 3000 and the local backend server runs on port 4000. The backend's Vercel Function entry points are under `backend/api/`.

## Vercel deployment (two projects)

Connect the same GitHub repository to two separate Vercel projects. Set the root directory separately for each project:

1. **FoodOps Frontend** — Root Directory: `frontend`; Framework Preset: Next.js; Production Branch: `main`.
2. **FoodOps API** — Root Directory: `backend`; Framework Preset: Other; Production Branch: `main`.

Do not set the repository root as either project's root. The conflicting root-level `vercel.json` has been removed. Keep each project's build/install settings scoped to its own application.

For GitHub Actions production deployment, configure these repository or production-environment secrets:
- `VERCEL_TOKEN`
- `VERCEL_ORG_ID`
- `VERCEL_FRONTEND_PROJECT_ID`
- `VERCEL_BACKEND_PROJECT_ID`

Configure the frontend Vercel project:
- `NEXT_PUBLIC_API_BASE_URL`: backend production origin.
- `SESSION_SECRET`: random secret of at least 32 characters while legacy frontend authentication remains active.
- `DATABASE_PATH`: local development only; do not rely on Vercel's function filesystem for persistent data.

Configure the backend Vercel project:
- `DATABASE_URL`: Neon pooled PostgreSQL connection string.
- `SESSION_SECRET`: random secret of at least 32 characters.
- `FRONTEND_ORIGIN`: exact frontend production origin.
- `ALLOW_SIGNUPS`: explicit signup policy.

Never commit credentials. Pull requests run validation only. A push to `main` deploys both Vercel projects only after both validation jobs pass. GitHub Actions currently installs each app's dependencies with `npm install`; per-app lockfiles and reproducible `npm ci` installation are still required before treating builds as fully reproducible.

## 324-tool implementation status

The completion branch maps all 324 catalogue entries across 29 modules to a module workflow, with named test references. The latest successful CI run verified the frontend typecheck, catalogue audit, unit tests and production build, as well as backend typecheck, tests, build and Vercel configuration validation. See `docs/FOODOPS_COMPLETION_MATRIX.md` and PR #5 for the evidence.

A passing static coverage audit and unit suite are not equivalent to full production acceptance. Tenant/outlet authorization integration tests, external service credentials, real persistence verification and staging acceptance remain required.

## Important production status

The repository has been separated into `frontend/` and `backend/`, but this is not yet a completed backend migration. Existing domain API routes and authentication still include SQLite dependencies in the frontend. The backend currently provides its Vercel health function, Neon/Drizzle foundation and initial auth/workspace/records functions; it does not yet replace the complete FoodOps domain API.

Vercel function filesystems are ephemeral. Do not use the existing SQLite database as production persistent storage on Vercel. Do not switch production traffic to the new backend until all domain APIs, authentication/session handling, tenant and outlet authorization, PostgreSQL migrations, data import/reconciliation, backup/restore, integration tests and staging acceptance are complete.

## Validation commands

```bash
(cd frontend && npm install && npm run typecheck && npm run audit:catalog && npm test && npm run build)
(cd backend && npm install && npm run typecheck && npm test --if-present && npm run build)
```
