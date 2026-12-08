# Smart Hospital & Pharmacy Management System — Project Plan

## Overview
Build a small, role-based hospital and pharmacy workspace around the essential care handoffs: patients book appointments, doctors record care, pharmacies fulfill prescriptions, and administrators approve providers and monitor activity.

## Architecture and stack
- **Frontend:** Existing React 19, TypeScript, React Router 8, Vite and Tailwind CSS 4 setup.
- **Current MVP data:** Typed browser storage with one shared state so changes made in one role are visible in the others.
- **Backend:** Express REST API with a PostgreSQL JSONB workspace store and browser storage fallback. No `DATABASE_URL` is configured, so the API runs in memory locally until PostgreSQL is provided. Authentication and normalized Prisma models remain future work.

## Role features
- **Patient:** Browse verified doctors by department, book an open slot, see appointments, prescriptions and lab requests.
- **Doctor:** See booked appointments, record consultation notes, prescribe a medicine or request a lab test, complete the visit.
- **Pharmacist:** Maintain medicine quantities and prices, view patient prescriptions, dispense available items and reduce stock safely.
- **Admin:** Review and approve/reject doctor and pharmacy registrations, manage departments, review system activity.

## Frontend plan
1. Build shared shell, role switcher, responsive navigation and reusable cards, tables and forms.
2. Implement each role's main work surface with clear empty and confirmation states.
3. Persist app state locally for a working prototype and link every workflow across roles.
4. Replace the storage adapter with authenticated REST calls when backend and database are configured.

## Backend plan
1. Replace the placeholder Prisma schema with focused User, Doctor, Pharmacy, Department, Appointment, Consultation, Prescription, LabRequest and Medicine models.
2. Add Express app, validation, centralized errors and JWT authentication/role middleware.
3. Add endpoints for discovery, slot booking, consultation, inventory/orders and provider verification.
4. Enforce unique doctor/time bookings and atomic stock reduction in database transactions.

## Database schema planning
Keep common identity and role on User; put role-specific profile fields in Doctor/Pharmacy; reference Department from Doctor; model Appointment with a doctor/time uniqueness constraint; connect Consultation to Appointment; store prescription lines and lab requests as child records; store Pharmacy medicine stock as an inventory record with nonnegative quantity constraints.

## API integration plan
Use a small typed service layer (`frontend/app/lib`) with endpoints grouped by workflow. Keep role permissions on the server. For the current prototype, the same service boundary is backed by browser storage to avoid pretending an unavailable database is connected.

## Milestones
- [x] Analyze starter project and screenshots.
- [x] Establish implementation plan and decision log.
- [x] Build shared app shell and all four role views.
- [x] Complete cross-role booking → consultation → prescription/lab → fulfillment flows in the browser-persisted MVP.
- [x] Add a runnable Express API, health endpoint, workspace persistence route and PostgreSQL JSONB store with in-memory development fallback.
- [ ] Configure a database URL and add authenticated, normalized workflow endpoints.
- [x] Synchronize workspace snapshots through REST while retaining browser storage when the API is unavailable.
- [ ] Add authenticated workflow operations and verify concurrency/authorization.

## Validation strategy
For the frontend milestone, manually exercise all four role handoffs, refresh persistence, responsive navigation, duplicate-slot blocking and stock underflow prevention. For backend integration, validate auth boundaries, appointment uniqueness, transactional stock changes, provider approvals and API error states.
