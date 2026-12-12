# FoodOps Architecture

## Goal

One Git repository with two independently installable applications. The frontend owns presentation and browser interaction. The backend owns authentication, authorization, business operations, persistence and integrations.

## Repository boundaries

```text
foodops/
├── frontend/
│   ├── app/                  # Next.js routes, workspaces and current legacy API routes
│   ├── data/                 # 29-module / 324-tool catalogue
│   ├── lib/engines/          # Domain calculation and workflow engines
│   ├── lib/                  # Auth, persistence adapters and utilities
│   ├── scripts/              # Catalogue coverage audit
│   ├── tests/                # Domain unit tests
│   ├── package.json
│   └── next.config.ts
├── backend/
│   ├── api/                  # Vercel Node.js Function entry points
│   ├── scripts/              # SQLite export, PostgreSQL import and verification
│   ├── src/
│   │   ├── auth/              # Session and identity services
│   │   ├── db/                # Neon client and Drizzle schema
│   │   ├── lib/               # Environment and HTTP helpers
│   │   └── routes/             # Backend route handlers
│   ├── drizzle/               # Versioned SQL migrations
│   └── package.json
├── .github/workflows/        # Independent CI and gated Vercel deployment
└── docs/
```

There is intentionally no root npm package manifest and no root Vercel configuration. Vercel projects are rooted in their respective app directories.

## Runtime choices

- TypeScript + Node.js for both applications.
- Next.js App Router for frontend.
- Vercel Node.js Functions for backend HTTP endpoints. Handlers must be stateless and request-scoped.
- Neon PostgreSQL with Drizzle ORM for production persistence; use the pooled connection string for serverless traffic.
- Run migrations as a controlled release step, never during a Vercel request.
- Move long-running jobs and scheduled work outside the request lifecycle when they exceed serverless execution limits.

## Ownership rules

1. Frontend must not import backend database modules or access PostgreSQL directly.
2. Frontend calls backend through a typed HTTP client.
3. Backend validates all request inputs at the boundary, derives tenant/workspace/outlet identity from the authenticated session, and enforces authorization in services.
4. Repositories own database reads and writes. Business rules remain in domain services, not route handlers or UI components.
5. All tenant-owned records are scoped by organization/workspace and outlet where applicable.
6. Never treat Vercel function-local SQLite files as durable or shared production storage.
7. Health endpoints must not expose credentials or sensitive database details.

## Current implementation status

- Frontend contains the Next.js application, 29 module workspaces, domain engines and legacy API routes.
- The completion branch has 324 catalogue entries mapped to module workflows and named test references. Its latest recorded successful CI run reports 430 passing frontend unit tests, a passing frontend typecheck/build, and passing backend typecheck/tests/build. This is implementation evidence, not end-to-end release acceptance.
- Existing frontend API routes and authentication still depend on SQLite.
- Backend contains Vercel auth, workspace and records functions, a Neon/Drizzle schema, a SQLite export/import/verification path, and a local Node server.
- The migration importer stages legacy source rows into typed shadow tables and JSONB payloads; this does not mean all domain data has been normalized or all legacy API routes have been migrated.
- Backend domain API cutover, production session cutover, staging import/reconciliation and backup/restore rehearsal remain incomplete.

## Deployment model

Create two Vercel projects connected to the same repository:

1. Frontend project: Root Directory `frontend`, Framework Preset Next.js.
2. Backend project: Root Directory `backend`, Framework Preset Other (Node.js Functions).

Both use `main` as the production branch. Keep environment variables scoped to the project that needs them. GitHub Actions validates both applications and deploys each project only after both validation jobs pass on a push to `main`. Configure the Vercel token, organization ID and each project ID as GitHub Actions secrets.

## Production release gates

- Commit an independent lockfile for each application and use `npm ci` in CI.
- Every migrated API has input validation, authentication, authorization, tenant/outlet isolation, consistent errors and integration tests.
- Neon migrations apply cleanly to a fresh database and an existing staging database.
- SQLite data is exported, imported, reconciled and backed up; verify IDs, row counts, inventory movements, financial balances and GST totals.
- Test backup and restore from the exact staged data.
- Verify CORS, secure cookie settings, CSRF protections where cookie auth is used, rate limits and audit logs.
- End-to-end tests cover login, workspace/outlet switching, all 324 tool workflows, persistence, exports and role restrictions.
- Production traffic is switched only after staging acceptance and a tested rollback/restore procedure.
