# FoodOps Migration Plan

## Phase 1 — Repository boundary and baseline

- [x] Keep a single Git repository with `frontend/` and `backend/` applications.
- [x] Add npm workspace scripts for independent development, builds and type checks.
- [x] Document current-state limitations and target architecture.
- [ ] Add and commit a reproducible lockfile; verify clean root and Vercel-root installs.
- [ ] Verify both Vercel projects build from configured root directories.

## Phase 2 — Backend foundation

- [x] TypeScript Node.js backend package and Vercel Functions directory.
- [x] PostgreSQL connection pool for transactional workflows.
- [x] Drizzle schema and initial versioned PostgreSQL baseline.
- [x] Health endpoint verifies a real PostgreSQL query and returns 503 if unavailable.
- [x] Core users, organizations, memberships, outlets, records and audit/invitation schema.
- [ ] Add complete backend auth/session middleware and security controls.
- [ ] Add typed repositories and integration tests for all domain entities.

## Phase 3 — Domain API migration (not complete)

The current frontend still contains 13 SQLite-backed API route handlers. They must remain available until backend replacements are implemented and verified.

Order:
1. Authentication/session and workspace switching.
2. Business setup and permissions.
3. Menu costing and recipes.
4. Inventory, batches and stock ledger.
5. Vendors, procurement, purchase orders and GRN.
6. POS, orders, payments, refunds and kitchen.
7. Customers, delivery and platform integrations.
8. Finance, reconciliation, GST/tax and food safety.
9. Staff, payroll, franchise and reporting.

For each domain: port schemas, validation, services and repository operations; add integration tests; verify tenant/outlet isolation; switch the frontend API client; then remove the legacy route.

## Phase 4 — Data migration and reconciliation

- [x] Read-only SQLite export with table, column, primary-key, unique-index and foreign-key metadata.
- [x] PostgreSQL typed shadow-table import for every exported source table.
- [x] Immutable JSONB staging copy and migration ledger.
- [x] Relational import for identity/workspace data and records.
- [x] Row-count verification for JSONB staging and typed shadow tables.
- [ ] Run export against a verified production SQLite backup.
- [ ] Apply migrations to a real Neon staging database.
- [ ] Verify foreign-key relationships, tenant/outlet ownership and orphan records.
- [ ] Reconcile inventory quantities, stock movements, cash balances, tax totals and financial reports.
- [ ] Complete backup/restore and cutover rehearsal.
- [ ] Decide whether any legacy sessions can be safely restored; current importer intentionally invalidates them and requires sign-in again.

## Phase 5 — Release and cutover

- [ ] Migrate all domain APIs and remove all runtime SQLite imports from frontend.
- [ ] Run clean install, frontend/backend type checks, tests and production builds.
- [ ] Deploy separate frontend and API Vercel staging projects.
- [ ] Configure Neon pooled runtime and direct migration connection strings.
- [ ] Run end-to-end tests against staging.
- [ ] Confirm rollback plan and cut over only after data reconciliation is approved.

## Release rule

A successful build is not proof of a production migration. Do not route production traffic to the new API until Phase 3, Phase 4 and Phase 5 release gates are complete.
