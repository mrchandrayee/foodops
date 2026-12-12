# FoodOps Backend

TypeScript Node.js API functions for Vercel, backed by Neon PostgreSQL.

## Local development

The local Node server currently exposes the database-backed health endpoint. Use Vercel's local function runtime or the deployed preview to exercise the Vercel function routes.

```bash
npm install
cp .env.example .env
npm run dev
```

## Required environment

- `DATABASE_URL`: Neon pooled PostgreSQL connection string for runtime requests.
- `DIRECT_URL`: direct Neon connection string for migrations and import jobs.
- `SESSION_SECRET`: random secret of at least 32 characters, shared with the frontend only during a coordinated auth cutover.
- `FRONTEND_ORIGIN`: exact frontend origin for credentialed CORS. Use frontend/API custom domains under the same registrable site for reliable SameSite=Lax cookie behavior; coordinate the frontend proxy before cutover.
- `ALLOW_SIGNUPS`: set to `false` when public registration should be disabled.
- `DB_POOL_MAX`: small serverless pool size; defaults to 2.
- Optional email: `RESEND_API_KEY`, `EMAIL_FROM`, `APP_URL`.

Never commit real secrets or export files.

## Current API functions

- `GET /api/health`: performs a real PostgreSQL connectivity check.
- `POST /api/auth/login`, `POST /api/auth/register`, `GET /api/auth/me`, `POST /api/auth/logout`: Neon-backed password and session endpoints.
- `GET /api/workspace`: current organization, memberships, outlets and invitations.
- `POST /api/workspace/*`: workspace switching, outlet/member management and invitation flows.
- `GET|POST|DELETE /api/records`: tenant/outlet-scoped record operations.

These functions are implemented but are not yet the complete replacement for the existing frontend API. The frontend still has SQLite-backed domain routes. Do not switch the application login or API base URL to this backend until all required domain routes have been migrated and tested together.

## Database migration

1. Make a read-only backup of the SQLite database and verify the backup can be opened.
2. Export using `npm run db:export` with `DATABASE_PATH` set to the backup.
3. Apply the reviewed baseline to a fresh Neon staging database using `npm run db:migrate` and `DIRECT_URL`.
4. Import using `SQLITE_EXPORT_FILE` and `DIRECT_URL`.
5. Run `npm run db:verify` against the same export and database.
6. Reconcile foreign keys, tenant/outlet ownership, inventory balances, POS payments/refunds, cash closings, tax/GST totals and reports before cutover.

The importer creates typed `foodops_legacy_*` shadow tables and an immutable JSONB copy for every source table. It also materializes selected identity/workspace tables. Shadow tables intentionally preserve source columns and metadata; they are not yet the final normalized domain schema, and foreign-key constraints must be validated before production use. Legacy sessions are not restored because the SQLite session table did not persist workspace/outlet context; users must sign in again after cutover.

## Validation

```bash
npm run typecheck
npm run build
npm run db:check
```

A successful CI build does not prove a live Neon migration or production deployment. The domain API and data-reconciliation release gates remain mandatory.
