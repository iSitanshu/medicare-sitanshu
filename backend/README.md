# CareLoop API

Express REST API for account sessions and hospital/pharmacy workflows.

## Start

```sh
cp .env.example .env
npm install
npm run dev
```

Without `DATABASE_URL`, demo users and the shared workspace run in process memory. With PostgreSQL configured, startup applies `src/db/migrations/001_initial.sql`, seeds demo accounts, and stores both the role workspace view and normalized account, provider, appointment, consultation, prescription, lab, department, availability, and medicine records. The API prefers `DATABASE_URL_POOLED` for runtime connections when set, then falls back to `DATABASE_URL`.

Set `JWT_SECRET` to a random secret of at least 32 characters in production. Set `DATABASE_SSL=true` when the PostgreSQL provider requires TLS. `FRONTEND_ORIGIN` and the optional comma-separated `CORS_ORIGINS` control allowed browser origins. CORS origins are matched exactly after trimming trailing slashes; browser `OPTIONS` requests use the same policy as regular requests.

## Demo sessions

All demo accounts use `CareLoop123!`:

- `patient@careloop.test`
- `doctor@careloop.test`
- `pharmacy@careloop.test`
- `admin@careloop.test`

Additional demo clinician and patient accounts are seeded for the sample schedule.

## Endpoints

- `GET /api/health` reports API and storage status.
- `POST /api/auth/login` exchanges email and password for a signed bearer token.
- `GET /api/auth/me` returns the current active account.
- `GET /api/workspace` returns role-scoped workspace data.
- `PUT /api/workspace` applies role-limited changes. PostgreSQL writes run in a transaction with a lock; the API checks appointment collisions, record ownership, prescription status and nonnegative inventory before committing.

The browser keeps account sessions separately and keeps a local per-account workspace copy for the current session and offline writes.
