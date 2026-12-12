# FoodOps Architecture

## Goal

Keep one repository with two independently installable applications. The frontend owns presentation. The backend owns authentication, authorization, business operations, persistence and integrations.

## Repository structure

```text
foodops/
├── frontend/
│   ├── app/                  # Next.js routes, layouts, UI and legacy API routes
│   ├── data/                 # Existing catalog data
│   ├── lib/                  # Existing frontend utilities and legacy data layer
│   ├── tests/
│   ├── package.json
│   └── next.config.ts
├── backend/
│   ├── api/                  # Vercel Node.js Function entry points
│   ├── src/
│   │   ├── db/               # Neon client and Drizzle schema
│   │   ├── lib/              # Environment and HTTP helpers
│   │   ├── routes/           # Backend route handlers
│   │   └── server.ts         # Local development server
│   ├── drizzle/              # Versioned SQL migrations
│   ├── package.json
│   └── vercel.json
├── .github/workflows/        # CI and gated deployments
└── docs/
```

The root intentionally has no npm package manifest and no Vercel project configuration. Install, build and deploy each app from its own directory.


The frontend additionally contains the 29-module/324-tool catalogue, dedicated workspaces, domain engines, the catalogue coverage audit and domain unit tests. The backend also contains data export/import and verification scripts; these do not mean the live SQLite domain APIs have been migrated.

## Runtime choices

- TypeScript + Node.js for both applications.
- Next.js App Router for the frontend.
- Vercel Node.js Functions for backend HTTP endpoints; handlers must be stateless and request-scoped.
- Neon PostgreSQL with Drizzle ORM for production persistence.
- Use Neon's pooled connection string for serverless runtime traffic. Run migrations as a controlled release step, not during a Vercel request.
- Keep long-running jobs and scheduled work outside the request lifecycle when they exceed serverless execution limits.

## Ownership rules

1. Frontend must not import backend database modules or access PostgreSQL directly.
2. Frontend calls backend through a typed HTTP client.
3. Backend validates every input at the boundary (Zod), derives tenant/workspace identity from the authenticated session, and enforces authorization in services.
4. Repositories own database reads/writes. Business rules stay in domain services, not UI components or route handlers.
5. All tenant-owned records must be scoped by tenant/workspace and outlet where applicable.
6. Health endpoints must not expose secrets or sensitive database details.
7. Never treat Vercel function-local SQLite files as durable or shared production storage.

## Current implementation status

- `frontend/` contains the existing Next.js application, business tools and legacy API route handlers.
- Legacy frontend API routes and authentication still use the SQLite-backed implementation.
- `backend/` contains a Vercel health function, local Node development server, and initial Neon/Drizzle schema/client.
- Backend domain API migration, production authentication/session migration, and SQLite-to-Neon data migration are incomplete.
- The frontend Next.js configuration uses Vercel's native build output; it does not force standalone output.
- The repository-root Vercel config was removed because deployment is configured from each app's root directory.
- The completion branch maps all 324 catalogue tools across 29 modules to workflows with named test references. Latest CI passed frontend typecheck, route audit, unit tests and production build, plus backend typecheck, tests, build and Vercel configuration validation. This is code-level verification, not full staging acceptance.

## Deployment model

Create two Vercel projects connected to this same repository:

1. Frontend project: Root Directory `frontend`, Framework Preset Next.js.
2. Backend project: Root Directory `backend`, Framework Preset Other (Node.js Functions).

Both use `main` as the production branch. Keep environment variables scoped to the project that needs them. GitHub Actions validates both applications and deploys each project only after both checks pass on pushes to `main`. Configure Vercel token, organization ID, and the two project IDs as GitHub Actions secrets.

## Production release gates

- Frontend and backend install/build/typecheck pass independently in CI.
- Commit a lockfile for each application and use `npm ci` for reproducible installs.
- Every migrated API has input validation, authentication, authorization, tenant isolation, consistent errors and integration tests.
- Neon migrations apply cleanly to a fresh database and an existing staging database.
- Existing SQLite data has been exported, imported, reconciled and backed up.
- CORS, cookie settings, CSRF protections where cookie auth is used, rate limiting and audit logging are tested.
- Smoke tests cover login, workspace switching, inventory, procurement, menu costing, POS and all enabled workflows.
- Production traffic is switched only after staging acceptance and a verified rollback/restore procedure.
