# Patient-Dairy (HomeoCare)

Full-stack **Homeopathic Clinic Management System** built with **React (Vite + Tailwind CSS + Framer Motion + Recharts)**, **Python Flask REST API**, and **MongoDB**.

## Repository Layout

> **Deployment Note:** `homeocare/backend` and `homeocare/frontend` are kept at their original paths to remain compatible with Vercel / Render Root Directory configurations.

```text
Patient-Dairy/
├── README.md                  # Project overview & quick start
└── homeocare/
    ├── render.yaml            # Render deployment blueprint (rootDir: homeocare/backend)
    ├── backend/               # Flask REST API + MongoDB + ReportLab PDF service
    │   ├── .gitignore
    │   ├── .env.example
    │   ├── app/
    │   │   ├── config/        # Environment settings & PyMongo DB/index setup
    │   │   ├── models/        # Document builders & validation rules
    │   │   ├── routes/        # Flask Blueprints per domain (incl. health_routes)
    │   │   ├── services/      # Analytics ($facet), patient profile sync & PDF generation
    │   │   ├── utils/         # Validators, IST time, atomic counters, pagination & audit
    │   │   ├── extensions.py  # Shared Flask extensions (JWT, CORS, Flask-Limiter)
    │   │   ├── errors.py      # Centralized JSON HTTP, 413, 429 & JWT error handlers
    │   │   ├── middleware.py  # Security response headers
    │   │   └── __init__.py    # Application factory (create_app)
    │   ├── tests/             # API pytest suite
    │   ├── pyproject.toml
    │   ├── requirements.txt
    │   └── run.py
    └── frontend/              # React + Vite SPA
        ├── .gitignore
        ├── .env.example
        ├── src/
        │   ├── components/
        │   │   ├── ui/        # Reusable UI primitives (modals, spinners, cards)
        │   │   └── modals/    # Domain workflow modals (patient, visit, Rx, etc.)
        │   ├── constants/     # Shared UI class tokens
        │   ├── context/       # AuthContext, ThemeContext & ToastContext
        │   ├── hooks/         # Custom React hooks (useDebounce)
        │   ├── layouts/       # Dashboard shell (sidebar + topbar)
        │   ├── pages/         # Route-level pages (lazy-loaded)
        │   ├── routes/        # AppRoutes & route guards (Protected / PublicOnly)
        │   ├── services/      # Modular domain API clients + shared axios client
        │   ├── styles/        # Tailwind CSS entry
        │   └── utils/         # Pure date/age formatting utilities
        ├── jsconfig.json      # @/* path alias config
        ├── vite.config.js
        └── vercel.json
```

## Quick Start

### Prerequisites
- Python 3.11+
- Node.js 18+
- MongoDB 6+ (local `mongodb://localhost:27017` or MongoDB Atlas)

### 1. Backend
```bash
cd homeocare/backend
python -m venv venv
# Windows: venv\Scripts\activate  |  macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python run.py
```
Runs at `http://localhost:5000` (health check: `GET /api/health`).

### 2. Frontend
```bash
cd homeocare/frontend
npm install
cp .env.example .env
npm run dev
```
Runs at `http://localhost:5173`.

### 3. Backend Tests
```bash
cd homeocare/backend
pytest tests/test_api.py -v
```

## Security Highlights
- Werkzeug 3.x salted password hashing (`scrypt`) with `8–128` character limits.
- Stateless JWT auth with server-side `token_blocklist` revocation on logout and `token_version` invalidation on password change.
- Rate limiting (`Flask-Limiter`) on authentication endpoints.
- Fail-fast production secret enforcement (`>= 32` chars for `SECRET_KEY` and `JWT_SECRET_KEY`) and `2 MB` request payload limit.
- XML escaping in ReportLab PDF generation and strict `YYYY-MM` regex validation.
- Soft-delete (`is_deleted: true`) for clinical retention, IST (`Asia/Kolkata`) date handling, and atomic MongoDB sequence counters.
