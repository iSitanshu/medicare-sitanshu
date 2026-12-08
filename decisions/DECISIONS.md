# Decision Log

## D-001 — Use a shared role-based workspace
- **Requirement:** Complete the four essential role workflows with a clean, maintainable UI.
- **Decision:** Build one React application with a role switcher and shared components rather than four disconnected dashboards.
- **Reason:** The repository is a React Router shell and role switching makes the full workflow easy to review in a single app.
- **Impact:** Reusable layouts and shared application state support cross-role handoffs.

## D-002 — Use a local persistence adapter for the first working milestone
- **Requirement:** Make the core interactions usable now despite an absent backend service and database.
- **Decision:** Persist the prototype's typed workflow state in browser storage behind a small storage module.
- **Reason:** The backend contains only a placeholder Prisma schema and no server entry point; `DATABASE_URL` is empty and no project PDF/architecture text is present.
- **Impact:** The UI works and changes survive refresh in the same browser, but data is not shared across devices/users and this is not production authentication. The module boundary is intended to be replaced with REST calls.

## D-003 — Keep workflow entities focused
- **Requirement:** Support appointments, consultations, prescriptions, lab requests, inventory and verification without unnecessary complexity.
- **Decision:** Model only those workflow records in the frontend prototype and defer expanded reports, billing and lab operations.
- **Reason:** The provided screenshots and requirements center on these handoffs; the user requested essential workflows without over-engineering.
- **Impact:** The first implementation stays small while the schema plan captures the relationships needed for backend integration.

## D-004 — Add an API snapshot store before database setup
- **Requirement:** Provide a working backend boundary that can be used in local development before a PostgreSQL instance is configured.
- **Decision:** Add an Express workspace API with a PostgreSQL JSONB store when `DATABASE_URL` is set and process memory otherwise; keep browser storage as an offline fallback.
- **Reason:** The project has no configured database URL, and the existing frontend already represents shared workflow data as one typed workspace document.
- **Impact:** The UI can sync state to a backend now. Login, role authorization, normalized workflow tables and transactional domain operations remain future steps.
