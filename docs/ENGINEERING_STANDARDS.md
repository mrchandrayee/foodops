# FoodOps Engineering Standards

These standards are applied to new code and migration work. They are adapted to FoodOps' Next.js 16 + TypeScript frontend, Vercel Node API backend, Neon PostgreSQL and multi-tenant restaurant operations domain.

## Product and UI quality
- Keep information architecture task-first: outlet operators see the action and operational state before secondary analytics.
- Use existing Tailwind/design tokens and shared UI primitives; avoid one-off visual systems or duplicate component libraries.
- Prefer restrained typography, clear hierarchy, deliberate whitespace, consistent table density, and strong empty/loading/error states.
- Motion must explain state changes, preserve responsiveness, and respect reduced-motion preferences. Do not animate every card or page section.
- Support narrow mobile and desktop widths. Test long labels, large currency values, empty datasets, loading, validation failures, and permission-denied states.
- Meet accessible contrast, keyboard navigation, visible focus, semantic labels, and screen-reader announcements. Do not imitate Apple UI chrome where it conflicts with web conventions.

## Architecture
- frontend/ owns presentation, routing, form validation and typed API clients. It must not own a production database connection.
- backend/ owns authentication, authorization, tenant context, validation, persistence and audit events.
- Every business query and mutation must be scoped by organization and outlet from the authenticated server-side session. Never trust tenant IDs supplied by the browser.
- Use parameterized PostgreSQL statements and transactions for workflows affecting multiple rows, money or stock.
- Keep domain calculations pure and unit-testable. Persist calculated snapshots used by invoices, payouts and stock ledgers.
- Define normalized PostgreSQL tables and foreign keys before production cutover. Generic staging/shadow tables are migration safety nets, not the application data model.
- Preserve existing API response contracts during route migration or explicitly version and migrate every consumer in the same change.

## Security and privacy
- Sessions are revocable server-side records with secure, HttpOnly, SameSite cookies. Enforce expiry and account/membership status on every request.
- Enforce RBAC in backend handlers; UI hiding is not authorization. Default unknown roles to least privilege.
- Hash passwords with a modern password hash, rate-limit login/invitation endpoints, and avoid user enumeration.
- Store invitation token hashes only; never log raw tokens, credentials, secrets, payment data or customer personal data.
- Validate input with Zod at trust boundaries. Bound request sizes and list pagination.
- Apply restrictive CORS, CSRF/origin checks for cookie-authenticated mutations, security headers, and no-store on sensitive responses.
- Audit privileged workspace, financial, inventory and tax actions with actor, tenant, outlet and resource context.
- Do not expose stack traces or database errors to clients.

## Domain invariants
- Inventory changes and POS sale/refund/void operations must be atomic across stock, batches, recipe depletion, payments and audit ledger.
- Never allow negative stock unless an explicit business policy and audit trail permits it.
- Financial, GST and tax documents must use decimal-safe arithmetic (integer paise or PostgreSQL numeric), immutable issued-document snapshots and explicit rounding rules.
- Reconcile platform payouts, cash closings, refunds and tax summaries against their source ledger before migration acceptance.
- Enforce tenant/outlet ownership with composite foreign keys or equivalent database constraints where feasible.

## Verification and release gates
- Every route has tests for unauthenticated, forbidden-role, cross-tenant, malformed input, success, conflict and not-found cases.
- Test multi-step mutations for rollback on intermediate failure and concurrent requests for duplicate/overdraw protection.
- CI must run formatting/lint, frontend and backend typechecks, unit tests, migration checks and production builds.
- Browser/device test representative operator flows at mobile and desktop sizes; capture console/network errors and accessibility regressions.
- Run security checks for dependency vulnerabilities, secrets, unsafe headers/CORS, auth bypass, SQL injection and tenant isolation.
- Production release requires a verified SQLite backup, rehearsal import to isolated Neon staging, row-count and financial reconciliation, orphan/foreign-key checks, restore test, and documented rollback.
- Never merge or deploy a migration that switches reads/writes before all consumers and server components are moved and acceptance passes.

## Reference-guided workflow
Use mobile-agent testing patterns for persona/device coverage, web-check concepts for security and configuration diagnostics, security-audit-skill for focused threat reviews, agency-agents for specialist task decomposition, and UI/animation guidance from Apple Design and Emil's skills as design-review inputs. These are guidance sources, not dependencies to blindly copy or install.
