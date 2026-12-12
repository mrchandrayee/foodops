# FoodOps Migration Plan

## Phase 1 — Repository boundary and baseline

- [x] Keep a single Git repository with `frontend/` and `backend/` applications.
- [x] Add npm workspace scripts for independent development, builds and type checks.
- [x] Document current-state limitations and the target architecture.
- [ ] Add a reproducible lockfile and confirm clean installs in CI.
- [ ] Verify both Vercel projects can build from their configured root directories.

## Phase 2 — Backend foundation

- [x] TypeScript Node.js backend package and Vercel Functions directory.
- [x] Initial Neon serverless driver and Drizzle schema foundation.
- [x] Basic health endpoint.
- [ ] Complete schema constraints, indexes, tenant/workspace/outlet relations and migration files.
- [ ] Add request validation, structured errors, logging and auth middleware.

## Phase 3 — Domain API migration

Migrate one domain at a time. Keep the existing frontend route working until its backend replacement is tested, then switch the frontend API client and remove the legacy route.

Suggested order:
1. Health/config and authentication/session.
2. Business setup, workspace and user permissions.
3. Menu costing and recipes.
4. Inventory and stock ledger.
5. Vendors, procurement, purchase orders and GRN.
6. POS, orders and kitchen operations.
7. Customers, delivery and platform integrations.
8. Finance, reconciliation, GST/tax and food safety.
9. Staff, payroll, franchise and reporting.

For every domain: port schemas, service logic and repository operations; add unit/integration tests; verify tenant isolation; update frontend API calls; then remove the legacy SQLite route.

## Phase 4 — Data and security

- [ ] Design SQLite export and PostgreSQL import scripts.
- [ ] Reconcile row counts, IDs, balances, stock movements and financial totals.
- [ ] Test backup and restore.
- [ ] Verify password/session compatibility or require a controlled re-authentication.
- [ ] Enforce tenant/workspace/outlet access at the backend.
- [ ] Configure production CORS, cookies, CSRF strategy, rate limits and audit logs.

## Phase 5 — Release

- [ ] Run clean install, frontend build, backend build, type checks and tests.
- [ ] Deploy frontend and API to separate staging Vercel projects.
- [ ] Apply Neon migrations through a controlled release step.
- [ ] Run end-to-end and smoke tests against staging.
- [ ] Cut traffic over only after data reconciliation and rollback plan are approved.
