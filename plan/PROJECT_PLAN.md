# Smart Hospital & Pharmacy Management System — Project Plan

## Overview
Build a small, role-based hospital and pharmacy workspace around the essential care handoffs: patients book appointments, doctors record care, pharmacies fulfill prescriptions, and administrators approve providers and monitor activity.

## Architecture and stack
- **Frontend:** Existing React 19, TypeScript, React Router 8, Vite and Tailwind CSS 4 setup.
- **Application data:** Typed role-scoped REST state, mirrored into PostgreSQL workflow tables when configured; browser storage is account-partitioned fallback state.
- **Backend:** Express API with signed sessions, role-scoped reads and writes, PostgreSQL migrations, normalized workflow records, and an in-memory demo fallback when no `DATABASE_URL` is configured.

## Role features
- **Patient:** Browse verified doctors by department, book an open slot, see appointments, prescriptions and lab requests.
- **Doctor:** See booked appointments, record consultation notes, prescribe a medicine or request a lab test, complete the visit.
- **Pharmacist:** Maintain medicine quantities and prices, view patient prescriptions, dispense available items and reduce stock safely.
- **Admin:** Review and approve/reject doctor and pharmacy registrations, manage departments, review system activity.

## Frontend plan
1. Build shared shell, authenticated role workspaces, responsive navigation and reusable cards, tables and forms.
2. Implement each role's main work surface with clear empty and confirmation states.
3. Link booking, consultation, pharmacy fulfillment and provider review through the authenticated API.
4. Keep per-account browser storage available when API writes cannot be reached.

## Backend plan
1. Replace the placeholder contract with PostgreSQL tables for users, doctors, pharmacies, departments, appointments, consultations, prescriptions, lab requests, medicines and weekly availability.
2. Add Express app, validation, centralized errors and JWT authentication/role middleware.
3. Add endpoints for discovery, slot booking, consultation, inventory/orders and provider verification.
4. Enforce unique doctor/time bookings and atomic stock reduction in database transactions.

## Database schema planning
Keep common identity and role on User; put role-specific profile fields in Doctor/Pharmacy; reference Department from Doctor; model Appointment with a doctor/time uniqueness constraint; connect Consultation to Appointment; store prescription lines and lab requests as child records; store Pharmacy medicine stock as an inventory record with nonnegative quantity constraints.

## API integration plan
Use the typed auth and workspace clients in `frontend/app/lib`. Server-side role checks control workspace reads and writes; account-partitioned browser storage is the offline fallback.

## Milestones
- [x] Analyze starter project and screenshots.
- [x] Establish implementation plan and decision log.
- [x] Build shared app shell and all four role views.
- [x] Complete cross-role booking → consultation → prescription/lab → fulfillment flows in the browser-persisted MVP.
- [x] Add a runnable Express API, health endpoint, workspace persistence route and PostgreSQL JSONB store with in-memory development fallback.
- [x] Add signed sessions, role-scoped workspace operations, validation and PostgreSQL transaction locking.
- [ ] Configure a hosted database URL and replace demo account bootstrap with user registration and production account provisioning.
- [x] Synchronize workspace snapshots through REST while retaining browser storage when the API is unavailable.
- [x] Add authenticated workflow operations and server-side ownership/status/stock checks.
- [ ] Run end-to-end role handoff checks against PostgreSQL after environment credentials are configured.

## Validation strategy
For the frontend milestone, manually exercise all four role handoffs, refresh persistence, responsive navigation, duplicate-slot blocking and stock underflow prevention. For backend integration, validate auth boundaries, appointment uniqueness, transactional stock changes, provider approvals and API error states.
