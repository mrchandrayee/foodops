# IAPFSAI FoodOps

FoodOps is maintained as a single Git repository with two independently deployable applications.

## Repository layout

```text
foodops/
├── frontend/                 # Next.js 16 App Router application
│   ├── app/                  # UI routes and (temporarily) legacy API handlers
│   ├── data/                 # Existing catalogue and domain data
│   ├── lib/                  # Existing application helpers
│   ├── tests/                # Frontend/domain tests
│   └── package.json
├── backend/                  # TypeScript Node.js API for Vercel Functions
│   ├── api/                  # Vercel Node.js Functions (public /api/* endpoints)
│   ├── src/                  # API/domain, database and shared server modules
│   ├── drizzle/              # Database migration metadata and migrations
│   └── package.json
├── docs/                     # Architecture and migration notes
├── .github/workflows/        # CI
└── package.json              # npm workspaces and root scripts
```

## Stack

- Frontend: Next.js 16, React 19, TypeScript.
- Backend: Node.js, TypeScript, Vercel Node.js Functions.
- Database target: PostgreSQL on Neon, using Drizzle ORM and Neon's serverless driver.
- Hosting target: separate Vercel projects for the frontend and API, from this same repository.

## Local development

Use Node.js 22+ and npm.

Install dependencies from the repository root:

```bash
npm install
```

Run each application in a separate terminal:

```bash
npm run dev:frontend
npm run dev:backend
```

Useful validation commands:

```bash
npm run typecheck
npm run test
npm run build
```

Copy `frontend/.env.example` to `frontend/.env.local` and `backend/.env.example` to `backend/.env`, then set real local values. Never commit secrets.

## Vercel project layout

Create two Vercel projects connected to this repository:

1. **FoodOps Frontend** — Root Directory: `frontend`; Framework Preset: Next.js.
2. **FoodOps API** — Root Directory: `backend`; Node.js Functions are defined under `backend/api`.

Set `NEXT_PUBLIC_API_BASE_URL` in the frontend project to the deployed API origin. Set `DATABASE_URL`, `SESSION_SECRET`, `ALLOW_SIGNUPS`, and `FRONTEND_ORIGIN` in the backend project. Configure the Neon pooled connection string for runtime queries. Run Drizzle migrations as a release/deployment step, never from a request handler.

## Important: migration status

The folder split and deployable project scaffolding are in place, but the application is **not yet fully migrated to a production backend**:

- The frontend still contains 13 legacy business API route handlers.
- Those handlers currently depend on the existing SQLite-backed implementation.
- The backend currently has its health function and initial Drizzle/Neon foundation; domain APIs, auth/session flows and tenant-scoped repositories still need to be migrated.
- The SQLite data export/import and reconciliation process has not been completed.

Do not point production traffic at the new API or treat the Neon schema as live until the domain API migration, database migration, authentication/security checks and end-to-end tests have passed. The existing FoodOps workflows must be preserved during that migration.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the target boundaries and [docs/MIGRATION_PLAN.md](docs/MIGRATION_PLAN.md) for the migration order.
