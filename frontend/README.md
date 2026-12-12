# FoodOps Frontend

Next.js App Router frontend. Existing interface, business engines, test suite and legacy route handlers are preserved. The legacy route handlers still use SQLite; they must be ported to the backend before using a separately deployed frontend and backend in production.

Set NEXT_PUBLIC_API_BASE_URL to the backend origin after API client migration. For now same-origin /api routes remain required.
