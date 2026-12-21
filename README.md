# Patient-Dairy (HomeoCare)

Full-stack **Homeopathic Clinic Management System** built with **React (Vite + Tailwind CSS + Framer Motion + Recharts)**, **Python Flask REST API**, and **MongoDB**.

## Repository Layout

> **Deployment Note:** `homeocare/backend` and `homeocare/frontend` are kept at their original paths to remain compatible with existing Vercel / Render Root Directory configurations.

```text
Patient-Dairy/
├── README.md                  # Project overview & quick start
├── docs/
│   ├── API_DOCS.md            # REST API endpoint reference
│   └── ARCHITECTURE.md        # System architecture, folder guide & deployment map
└── homeocare/
    ├── render.yaml            # Render deployment blueprint (rootDir: homeocare/backend)
    ├── backend/               # Flask REST API + MongoDB + ReportLab PDF service
    │   ├── app/
    │   │   ├── config/        # Environment settings & PyMongo DB/index setup
    │   │   ├── models/        # Document builders & validation rules
    │   │   ├── routes/        # Flask Blueprints per domain
    │   │   ├── services/      # Analytics, patient profile sync & PDF generation
    │   │   ├── utils/         # Validators, serializers & audit logging
    │   │   ├── extensions.py  # Shared Flask extensions (JWT, CORS)
    │   │   ├── errors.py      # Centralized HTTP & JWT error handlers
    │   │   ├── middleware.py  # Security response headers
    │   │   └── __init__.py    # Application factory (create_app)
    │   ├── tests/             # API pytest suite
    │   ├── pyproject.toml
    │   ├── requirements.txt
    │   └── run.py
    └── frontend/              # React + Vite SPA
        ├── src/
        │   ├── components/
        │   │   ├── ui/        # Reusable UI primitives (modals, spinners, cards)
        │   │   └── modals/    # Domain workflow modals (patient, visit, Rx, etc.)
        │   ├── constants/     # Shared UI class tokens & route/config constants
        │   ├── context/       # AuthContext & ThemeContext
        │   ├── hooks/         # Custom React hooks (useDebounce)
        │   ├── layouts/       # Dashboard shell (sidebar + topbar)
        │   ├── pages/         # Route-level pages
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

## Documentation
- [REST API Reference](docs/API_DOCS.md)
- [Architecture & Deployment Guide](docs/ARCHITECTURE.md)
