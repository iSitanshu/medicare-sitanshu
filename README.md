# CareLoop

CareLoop is a role-based hospital and pharmacy workspace for appointment booking, clinical notes, prescriptions, medicine inventory, and provider review.

## Run locally

1. In `backend`, copy `.env.example` to `.env` and optionally set a PostgreSQL `DATABASE_URL`. If omitted, demo accounts and workspace data are kept in process memory.
2. Start the API with `cd backend && npm install && npm run dev`.
3. In another terminal, start the frontend with `cd frontend && npm install && npm run dev`.
4. Sign in with one of the demo accounts shown on the login screen. The demo password is `CareLoop123!`.

PostgreSQL setup is applied from `backend/src/db/migrations/001_initial.sql` at API startup. The API prefers `DATABASE_URL_POOLED` for runtime connections if present, otherwise it uses `DATABASE_URL`; it stores workspace state and mirrors the workflow records into PostgreSQL tables. API sessions use signed bearer tokens; the browser keeps the token in local storage. The frontend role account controls which collections the API permits it to update.

For a deployed setup, configure `DATABASE_URL`, a random `JWT_SECRET` of at least 32 characters, `FRONTEND_ORIGIN`, optional comma-separated `CORS_ORIGINS` for additional exact browser origins, and `VITE_API_URL` (API origin without a trailing slash) when the frontend and API use different origins. Set `DATABASE_SSL=true` for hosted PostgreSQL providers that require TLS.
