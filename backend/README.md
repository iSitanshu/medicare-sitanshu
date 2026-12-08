# CareLoop API

The Express API backs the shared workspace state used by the frontend.

## Run locally

```sh
npm install
npm run dev
```

The API listens on port `4000`. With no `DATABASE_URL`, it uses process memory so it can run without a database. To persist between restarts, set `DATABASE_URL` to a PostgreSQL connection string; the service creates its small JSONB workspace table on startup. Optionally set `DATABASE_SSL=true` for hosted PostgreSQL and `FRONTEND_ORIGIN` for the frontend origin (defaults to `http://localhost:5173`).

## Endpoints

- `GET /api/health` reports API and storage status.
- `GET /api/workspace` reads the shared role workspace (returns `null` before the first save).
- `PUT /api/workspace` saves a workspace document after validating its required collections.

The frontend synchronizes this document with the API when available and retains browser storage as an offline fallback.
