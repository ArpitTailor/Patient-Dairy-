# HomeoCare – Homeopathic Clinic Management System

A full-stack clinical management system built for homeopathic doctors using **React.js (Vite + Tailwind CSS + Framer Motion + Recharts)**, **Python Flask REST API**, and **MongoDB**.

## Architecture

```
homeocare/
  frontend/
    src/
      components/   # Animated modals, StatCard, CaseTaking, Visit, Prescription, Appointment modals
      pages/        # Dashboard, Patients, PatientProfile, Visits, Prescriptions, Medicines, Appointments, Settings
      layouts/      # Collapsible sidebar + Light/Dark topbar
      services/     # Axios client with JWT interceptor & API modules
      hooks/        # Debounced search hook
      context/      # AuthContext & ThemeContext
      utils/        # Date formatting & validation helpers
      styles/       # Tailwind CSS styles
  backend/
    app/
      config/       # Settings & PyMongo connection + index setup
      models/       # Validation & document builders
      services/     # Visit sync, patient profile aggregator, dashboard analytics, ReportLab PDF generator
      routes/       # Flask blueprints for Auth, Dashboard, Patients, Case Taking, Visits, Prescriptions, Medicines, Appointments
      utils/        # ObjectId/input validators, serializers, audit logging
    tests/          # End-to-end Flask + MongoDB pytest suite
    requirements.txt
    run.py
    .env.example
```

## Key Features

- **Doctor Authentication**: Registration, login, secure logout (JWT blocklist revocation), profile & clinic management, password change, and strict `doctor_id` isolation across all endpoints.
- **Dashboard**: Real-time counts for Total Patients, New Patients, Returning Patients, Today's Consultations, Upcoming Appointments, 6-month Recharts visualizations, and Audit Activity Feed.
- **Patient Management**: Auto-generated Patient IDs (`PT-1001`, ...), auto-calculated Age from DOB, immutable Registration Date, search by Name / Phone / Patient ID, edit, and delete with confirmation.
- **Homeopathic Case Taking (Sections A–E)**: Basic Complaints, Mental & Emotional History, Physical Symptoms, Medical History, and Doctor Observations (strictly clinical documentation; no automated diagnosis or medicine claims).
- **Patient Visit History (`visits` collection)**: Every consultation inserts a new visit document, computes `previous_visit_date` and `latest_visit_date`, preserves all previous visits and `registration_date`, displays a chronological timeline, and supports authorized historical date corrections with mandatory reasons logged to `audit_logs`.
- **Homeopathic Prescriptions & Catalogue**: Multi-medicine prescriptions, searchable doctor-managed Medicine Catalogue, printable preview, and official ReportLab PDF generation (`/api/prescriptions/:id/pdf`).
- **Appointments & Calendar**: Interactive monthly calendar, Today's / Upcoming / Follow-up Reminders / Completed / Cancelled queues.

## Local Development Setup

### Prerequisites
- Python 3.11+
- Node.js 18+
- MongoDB 6+ running locally (`mongodb://localhost:27017`) or MongoDB Atlas URI

### 1. Backend Setup

```bash
cd homeocare/backend
python -m venv venv
# Windows:
venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
python run.py
```

Backend runs at `http://localhost:5000`.

### 2. Run Backend Tests

```bash
cd homeocare/backend
pytest tests/test_api.py -v
```

### 3. Frontend Setup

```bash
cd homeocare/frontend
npm install
cp .env.example .env
npm run dev
```

Frontend runs at `http://localhost:5173`.

## Security & Healthcare Data Protection (India)

- Passwords hashed using Werkzeug PBKDF2-SHA256.
- Stateless JWT authentication with server-side `token_blocklist` revocation on logout (TTL-indexed).
- Every query and mutation is strictly scoped to `doctor_id` from the verified JWT identity.
- Security response headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Cache-Control: no-store`).
- Audit trail in `audit_logs` for logins, patient changes, historical date corrections, and PDF exports, aligned with India DPDP Act 2023 clinical confidentiality practices.

