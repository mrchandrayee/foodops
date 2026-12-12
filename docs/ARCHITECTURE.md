# FoodOps Architecture

## Goal

Keep one repository and two clear application boundaries. The frontend owns presentation and browser-facing experience. The backend owns authentication, authorization, business operations, persistence and integrations.

## Target repository structure

```text
foodops/
├── frontend/
│   ├── app/                  # Next.js routes, layouts and UI
│   ├── components/           # Reusable UI components
│   ├── features/             # Feature-oriented screens and client state
│   ├── lib/api/              # Typed API client; no database access
│   ├── public/
│   ├── tests/
│   └── package.json
├── backend/
│   ├── api/                  # Vercel Node.js Function entry points
│   ├── src/
│   │   ├── modules/          # Domain modules (inventory, POS, procurement...)
│   │   ├── services/         # Business workflows and calculations
│   │   ├── repositories/     # Drizzle persistence boundary
│   │   ├── db/               # Neon client and schema
│   │   ├── auth/             # Sessions, permissions and tenant context
│   │   └── lib/
│   ├── drizzle/              # Versioned SQL migrations
│   └── package.json
├── docs/
└── package.json
```

This is the target organization; existing files should be moved/refactored in small verified batches, not relocated mechanically.

## Runtime choices

- TypeScript + Node.js for both applications to share types and reduce operational complexity.
- Next.js App Router for the frontend.
- Vercel Node.js Functions for API endpoints; keep handlers stateless and request-scoped.
- Neon PostgreSQL using a pooled runtime connection, node-postgres/Drizzle for transactional workflows, and a separate direct connection for controlled migrations.
- Keep long-running jobs, scheduled work and external integrations out of request lifecycle when they exceed serverless execution limits; introduce a durable queue/worker only when the workload requires it.

## Ownership rules

1. Frontend must not import backend database modules or access PostgreSQL directly.
2. Frontend calls the backend through a typed HTTP client.
3. Backend validates every input at the boundary (Zod), derives tenant/workspace identity from the authenticated session, and enforces authorization in services.
4. Repositories own database reads/writes. Business rules stay in domain services, not UI components or route handlers.
5. All tenant-owned records must be scoped by tenant/workspace and outlet where applicable.
6. Migrations are versioned and run as a controlled release step, never during a Vercel request.
7. Health endpoints must not expose secrets or sensitive database details.

## Current state on main

- `frontend/` contains the existing Next.js application and 13 legacy API route handlers.
- The legacy routes still use the SQLite-backed implementation. SQLite is not an acceptable persistent production database on Vercel's ephemeral function filesystem.
- `backend/` contains a Vercel health function that performs a real PostgreSQL query, a local Node development server, a pooled PostgreSQL client, Drizzle core schema and versioned baseline migration.
- Read-only SQLite export now records column, primary-key, unique-index and foreign-key metadata. The importer can create typed PostgreSQL shadow tables and immutable JSONB staging copies, then materialize selected identity/workspace tables.
- Typed shadow tables are staging copies, not the final domain schema. Foreign-key enforcement and application repositories for all domain tables remain pending.
- Domain API migration, production auth/session migration, and SQLite-to-Neon data migration are incomplete.

## Deployment model

Use two Vercel projects connected to the same repository: one with root directory `frontend`, one with root directory `backend`. Keep environment variables scoped to the project that needs them. Verify Vercel workspace installation/build settings against the root npm workspaces before production deployment.

## Production release gates

- Frontend and backend install/build/typecheck pass independently and in CI.
- Every migrated API has input validation, auth, authorization, tenant isolation, consistent errors and integration tests.
- Neon migrations apply cleanly to a fresh database and an existing staging database.
- Existing SQLite data has been exported, imported, reconciled and backed up.
- CORS, cookie settings, CSRF protections where cookie auth is used, rate limiting and audit logging are tested.
- Smoke tests cover login, workspace switching, inventory, procurement, menu costing, POS and all enabled workflows.
