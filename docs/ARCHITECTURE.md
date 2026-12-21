# Architecture & Deployment Guide

## High-Level Flow

```text
Browser (React SPA)
   │  Vite proxy (/api) in dev  |  VITE_API_BASE_URL in prod
   ▼
Flask Application Factory (homeocare/backend/app/__init__.py)
   ├── middleware.py   → Security headers (nosniff, DENY, no-store)
   ├── errors.py       → JSON HTTP & JWT error handlers
   ├── extensions.py   → Flask-JWT-Extended & CORS setup
   ├── routes/         → REST blueprints scoped to verified doctor_id
   ├── services/       → Dashboard metrics, visit-date sync, ReportLab PDFs
   ├── models/         → Document builders & field validation
   └── config/         → PyMongo client, ping check & collection indexes
   ▼
MongoDB (homeocare)
   Collections: doctors, patients, case_takings, visits,
                prescriptions, medicines, appointments,
                audit_logs, token_blocklist (TTL)
```

## Deployment Mapping
Keeping `homeocare/backend` and `homeocare/frontend` at their existing paths avoids breaking live deployment root directories:
- **Backend (Render / Vercel Python):** `homeocare/backend` with entrypoint `run:app`
- **Frontend (Vercel):** `homeocare/frontend` with SPA rewrite in `vercel.json`

## Frontend Conventions
- Path alias `@/` maps to `homeocare/frontend/src/`.
- Pure, domain-agnostic building blocks live in `src/components/ui/`.
- Domain-specific workflow modals live in `src/components/modals/`.
- API calls are split per domain inside `src/services/` (`authApi.js`, `patientApi.js`, etc.) sharing one configured Axios instance in `apiClient.js`.
- Routing and auth guards live in `src/routes/`.

## Backend Conventions
- All business queries and mutations must scope records by `doctor_id` from JWT identity.
- Authentication tokens are revoked server-side via `token_blocklist` (TTL-indexed).
- Sensitive mutations and historical date corrections write entries to `audit_logs`.

## Security & Healthcare Data Protection (India)
- Passwords hashed with Werkzeug 3.x salted hashing (`scrypt` default) with `8–128` character validation.
- Stateless JWT auth with server-side `token_blocklist` revocation on logout and `token_version` invalidation on password change.
- Rate limiting (`Flask-Limiter`) on `/api/auth/login`, `/api/auth/register`, and `/api/auth/change-password`.
- Fail-fast production secret enforcement (`>= 32` chars for `SECRET_KEY` and `JWT_SECRET_KEY`) and `MAX_CONTENT_LENGTH` payload limit (2 MB).
- XML escaping in ReportLab PDF generation (`_esc()`) and strict `YYYY-MM` regex escaping on appointment month filters.
- Soft-delete (`is_deleted: true`) on patient and clinical records for medical retention & audit safety.
- IST (`Asia/Kolkata`, UTC+05:30) timezone helpers for daily/monthly clinic KPIs and appointments.
- Atomic MongoDB `counters` collection for race-free `PT-XXXX` patient codes and `visit_number` sequences.
- Strict per-doctor data isolation (`doctor_id`) and security response headers (`nosniff`, `DENY`, `Permissions-Policy`, `Strict-Transport-Security` in prod, `no-store`) aligned with India DPDP Act 2023 clinical confidentiality practices.
