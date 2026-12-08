# CareLoop — Hospital & Pharmacy Management

CareLoop is a role-based care workspace for patients, clinicians, pharmacy staff, and clinic administrators. It connects appointment booking, consultations, prescriptions, lab requests, inventory, and provider approval.

## Screenshots

### Architecture

![CareLoop architecture](docs/achitecture/medical_sitanshm.png)

### Patient

![Patient sign in](docs/patient/Patient_login.png)
![Find a doctor and book](docs/patient/find_doctor:appointment.png)
![Appointment booked](docs/patient/appointment_booked.png)
![Patient health records](docs/patient/patient_healt_records.png)

### Doctor

![Doctor consultation](docs/doctor/patient_appointment_consultant.png)
![Doctor profile](docs/doctor/doctor_profile.png)

### Pharmacy

![Pharmacy inventory](docs/shop/inventory.png)
![Patient medicine view](docs/shop/shop_detail_patient_medicine.png)

### Administration

![Provider verification](docs/admin/verify_doctor.png)
![Admin appointment report](docs/admin/appointment_report_in_dashboard.png)

## Technology

| Area | Stack | Version |
| --- | --- | --- |
| Frontend | React, React Router, Vite, TypeScript | React 19.3.1, React Router 8.5.3, Vite 8.4.1, TypeScript 5.9.3 |
| Backend | Node.js, Express, `pg`, `cors`, `dotenv` | Node 24 recommended; Express 5.3.0, `pg` 8.23.1, `cors` 2.8.6, `dotenv` 18.0.10 |
| Database | PostgreSQL | PostgreSQL 18 tested by the configured Neon database; local setup uses PostgreSQL 18 |
| Authentication | Signed bearer tokens; scrypt password hashes | Built into the backend |

Exact JavaScript dependency versions come from the checked-in lockfiles. The PostgreSQL data model and migration are in `backend/src/db/migrations/001_initial.sql`.

## Quick start (about 10 minutes)

### 1. Requirements

Install Node.js 24, npm, and PostgreSQL 18. The database commands below assume PostgreSQL is available locally on port `5432` and that the current shell user can create databases. If your local PostgreSQL user differs, set `PGUSER` before the commands.

### 2. Restore the database

The full schema-and-data dump belongs at `database/medicare_dump.sql`. **That dump file is not present in the current checkout yet**, so the restore command below will work once the export is added.

```sh
export PGUSER=postgres
dropdb --if-exists --username="$PGUSER" medicare_restore
createdb --username="$PGUSER" medicare_restore
psql --set ON_ERROR_STOP=on --username="$PGUSER" --dbname=medicare_restore --file=database/medicare_dump.sql
```

This drops only the disposable local database named `medicare_restore`; do not point `dropdb` at the hosted Neon database. The DDL-only copy is `database/schema.sql`. The demo data source is `database/seed-workspace.js`.

### 3. Configure and start the backend

Copy the sample environment file, then set `DATABASE_URL` to the local restore database. Leave `DATABASE_URL_POOLED` empty for local PostgreSQL.

```sh
cp backend/.env.example backend/.env
```

Set these values in `backend/.env`:

```dotenv
PORT=4000
DATABASE_URL=postgresql://postgres:YOUR_LOCAL_PASSWORD@localhost:5432/medicare_restore
DATABASE_URL_POOLED=
DATABASE_SSL=false
JWT_SECRET=local-development-secret-change-before-deploy
FRONTEND_ORIGIN=http://localhost:5173
CORS_ORIGINS=https://medicare-sitanshu-n7j2jg81u-sitanshus-projects-97fd1453.vercel.app
```

In terminal 1:

```sh
cd backend
npm ci
npm run dev
```

The API listens on **port 4000**. On startup it applies the migration and synchronizes the demo workspace. Health check: `http://localhost:4000/api/health`.

### 4. Configure and start the frontend

In terminal 2:

```sh
cp frontend/.env.example frontend/.env
cd frontend
npm ci
npm run dev
```

Open **http://localhost:5173**. The frontend calls the backend at `http://localhost:4000`; Vite proxies `/api` to port 4000 when `VITE_API_URL` is blank. For a separate frontend/API deployment, set `VITE_API_URL` to the API origin without a trailing slash and add the frontend origin to the backend's `CORS_ORIGINS`.

### Ports and environment variables

| Service | Port | Main settings |
| --- | ---: | --- |
| Frontend | 5173 | `VITE_API_URL` |
| Backend API | 4000 | `PORT`, `JWT_SECRET`, `FRONTEND_ORIGIN`, `CORS_ORIGINS` |
| PostgreSQL | 5432 | `DATABASE_URL`; optionally `DATABASE_URL_POOLED`, `DATABASE_SSL` |

The backend prefers `DATABASE_URL_POOLED` when set, then falls back to `DATABASE_URL`. Use a random `JWT_SECRET` of at least 32 characters in production.

## Demo logins

All four demo accounts use the password **`CareLoop123!`**.

| Role | Email |
| --- | --- |
| Patient | `patient@careloop.test` |
| Doctor | `doctor@careloop.test` |
| Pharmacy | `pharmacy@careloop.test` |
| Administrator | `admin@careloop.test` |

Unverified clinician and pharmacy accounts are blocked from signing in until approved by an administrator.

## Features

- **Patient:** Browse verified doctors by department, book available appointment slots, and review appointments, prescriptions, and lab requests.
- **Doctor:** Review assigned visits, save consultation notes, prescribe listed medicines, request lab tests, and manage weekly availability.
- **Pharmacy:** Review prescription queue, dispense prescriptions, maintain stock and prices, and prevent negative inventory.
- **Administrator:** Approve or reject clinician and pharmacy profiles, manage departments, and view clinic activity.
- Server-side bearer-token authentication, role-scoped workspace reads/writes, booking conflict checks, and PostgreSQL transaction locking.
- Responsive single-page interface with shared components and local per-account storage fallback.

## Folder structure

```text
frontend/
  app/
    components/       Shared UI, workflow, and authentication components
    lib/              Workspace types, local storage, and API clients
    pages/            Role-based workspace page
    routes/            React Router route entry points
  .env.example
backend/
  src/
    db/migrations/     PostgreSQL DDL
    middleware/        Authentication and role checks
    routes/            Authentication and workspace API routes
    services/          PostgreSQL/in-memory persistence and validation
  .env.example
  README.md
database/
  medicare_dump.sql   Full schema-and-data export (to be added)
  schema.sql          DDL-only copy
  seed-workspace.js   Demo workspace seed source
  README.md           Backup and restore notes
docs/                  Product screenshots and architecture image
```

## Limitations

- The full `database/medicare_dump.sql` export is not in this checkout yet; the restore test therefore remains pending.
- Demo accounts are seeded; registration, password reset, and account administration are not implemented.
- The API retains a workspace JSON snapshot for the current UI and mirrors records into PostgreSQL tables; it is a demo architecture, not a production medical-record platform.
- Without `DATABASE_URL`, backend data is held in process memory and is lost when the backend restarts. Browser storage is a per-account fallback.
- Use synthetic data for demos. Production deployment still needs a configured database, secret management, HTTPS, and a security/privacy review.
