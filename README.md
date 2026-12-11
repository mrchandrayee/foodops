# IAPFSAI FoodOps

**Restaurant & Cloud Kitchen Operations workspace** by IAPFSAI Technologies.

A Next.js App Router + TypeScript starter containing a 29-module / 324-entry FoodOps catalogue (single source: `data/catalog.json`), account registration/login, per-user records and a local SQLite database.

> **Project status:** starter/demo scaffold. It is not yet a production-certified SaaS or a complete implementation of 324 individually validated business calculators. See [Known limitations](#known-limitations).

## Features in this repository

- Next.js App Router + TypeScript.
- SQLite database created locally at `storage/foodops.sqlite`; runtime files are kept out of the source catalogue.
- Free account registration and login.
- Password hashing with bcrypt.
- HTTP-only signed session cookie.
- Per-user record isolation in API queries.
- 29 catalogue modules and 324 catalogue entries.
- Save and delete tool records; export user records as CSV.
- Dockerfile and Docker Compose for a single-host deployment.
- SQLite online backup script.

## Requirements

- Node.js 22+
- npm
- Git

## Run locally

```bash
git clone https://github.com/YOUR-ACCOUNT/iapfsai-foodops.git
cd iapfsai-foodops
cp .env.example .env
```

Set a unique secret in `.env`:

```bash
openssl rand -base64 32
```

Paste the generated value into `SESSION_SECRET`, then:

```bash
npm install
npm run dev
```

Open http://localhost:3000. The SQLite database is created automatically.

## Run with Docker

```bash
cp .env.example .env
# Set a strong SESSION_SECRET in .env
docker compose up -d --build
```

The Compose configuration stores SQLite data in a persistent Docker named volume. Keep one app instance writing to this database. Back it up regularly.

## Environment variables

| Variable | Purpose |
|---|---|
| `SESSION_SECRET` | Required strong signing secret; use a random value of 32+ characters |
| `DATABASE_PATH` | SQLite file path; defaults to `./storage/foodops.sqlite` |
| `ALLOW_SIGNUPS` | Set `false` to disable public account registration |\n| `RESEND_API_KEY` | Optional Resend API key for sending workspace invitation emails |\n| `EMAIL_FROM` | Verified sender address used by Resend (for example `FoodOps <noreply@example.com>`) |\n| `APP_URL` | Public application URL used to build invitation links (for example `https://foodops.example.com`) |

Never commit `.env`, `.env.local`, database files, credentials, API tokens or private keys.

## GitHub repository setup

1. Create an **empty** repository named `iapfsai-foodops` (do not initialize it with a README, license or gitignore because this project already contains them).
2. In this project directory, run:

```bash
git init
git add .
git status
git commit -m "Initial IAPFSAI FoodOps project"
git branch -M main
git remote add origin https://github.com/YOUR-ACCOUNT/iapfsai-foodops.git
git push -u origin main
```

3. Review repository visibility and confirm that no secrets or customer data are included before publishing publicly.

GitHub guide: https://docs.github.com/en/repositories/creating-and-managing-repositories/quickstart-for-repositories

## Database and multi-user model

This build uses a **single SQLite database file on the application host**. Multiple people can access the same running application over a network, but each signed-in account sees only records associated with its user ID.

SQLite is a good fit for a small, single-instance deployment. SQLite serializes writes; do not share the same database file across multiple application servers or place it on a network filesystem. For higher write concurrency or horizontal scaling, migrate to a managed PostgreSQL service.

A static GitHub Pages deployment cannot run this Node.js API or host this persistent SQLite database. GitHub stores and versions the source code; a separate application host and persistent database are required.

## Known limitations — read before production use

- The catalogue contains 29 modules / 324 tool entries. Some tool names are IAPFSAI-designed equivalents because the source product did not publish all original tool names.
- Each entry currently opens a generic record workspace with starter fields. This is **not** 324 individually validated calculation engines or exact replicas of original Excel/Word/PDF tools.
- Calculator-labelled entries do not yet implement all business-specific formulas.
- No production POS, payment, GST filing, FSSAI, Zomato/Swiggy, payroll statutory or other live third-party integrations are connected.
- Add rate limiting, email verification, password reset, CSRF/origin protection, audit logs, admin controls, monitoring and security testing before internet-facing production use.
- The app has not been security-audited or load-tested.

## License and ownership

Copyright (c) IAPFSAI Technologies Private Limited. All rights reserved.

This repository is publicly visible for review and collaboration, but public visibility does not grant permission to reuse, redistribute, modify or commercially exploit the source. Obtain written permission from IAPFSAI Technologies Private Limited before reuse.
