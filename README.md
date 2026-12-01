# UniShare

UniShare is an academic community platform built as a pnpm monorepo with a React/Vite frontend and an Express/Supabase backend.

## Requirements

- Node.js version supported by the workspace dependencies (Node.js 22 LTS recommended).
- pnpm.
- Supabase project credentials.
- Resend credentials for email delivery features.

## Install dependencies

From the repository root:

```bash
pnpm install
```

## Configure environment

Create `server/.env` from `server/.env.example` and provide the required server-side values:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `RESEND_API_KEY`
- `RESEND_FROM_EMAIL`
- `VOLUNTEER_NOTIFICATION_EMAIL`
- `CORS_ORIGINS` (comma-separated allowed origins)
- `PORT`

Create `client-v2/.env` from `client-v2/.env.example` and provide:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_API_URL` (the backend base URL, for example the local server URL during development)

Never commit real environment files or expose the Supabase service-role key in frontend variables.

## Run locally

From the repository root:

```bash
pnpm dev
```

The root script starts the server and frontend concurrently. The server defaults to port `3001`; Vite uses its configured development defaults.

## Workspace commands

```bash
pnpm --filter server build
pnpm --filter client-v2 build
pnpm --filter client-v2 lint
```

## Database SQL

SQL files in `server/sql/` are reviewed migration scripts. They are not executed automatically by the application. Review them against the live Supabase schema and apply them manually when approved.
