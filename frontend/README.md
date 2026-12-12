# FoodOps Frontend

Next.js 16 + React 19 user interface. This package owns rendering and user interaction. Database operations and business APIs belong in the backend application.

## Development

From the repository root:

```bash
npm install
npm run dev:frontend
```

Configure `NEXT_PUBLIC_API_BASE_URL` for the API origin.

## Migration boundary

The existing frontend still has SQLite-backed legacy API handlers and server modules in this migration branch so the current product is not broken. Do not deploy this app as a backendless production system. Those handlers must be migrated domain-by-domain to the backend and removed only after tests and data reconciliation pass.
