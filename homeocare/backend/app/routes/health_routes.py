from flask import Blueprint, jsonify

from app.config import get_db

health_bp = Blueprint("health", __name__)


@health_bp.get("/")
def index():
    return (
        jsonify(
            {
                "service": "HomeoCare API",
                "status": "running",
                "health": "/api/health",
                "message": "Backend API is live. Deploy homeocare/frontend on Vercel with VITE_API_BASE_URL pointing to /api on this domain.",
            }
        ),
        200,
    )


@health_bp.get("/api/health")
def health_check():
    db = get_db()
    db.command("ping")
    return (
        jsonify(
            {"status": "healthy", "service": "HomeoCare API", "database": "mongodb"}
        ),
        200,
    )
