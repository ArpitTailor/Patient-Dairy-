from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity
from pymongo import DESCENDING

from app.config import get_db
from app.services import get_dashboard_metrics
from app.utils import parse_object_id, serialize_doc

dashboard_bp = Blueprint("dashboard", __name__, url_prefix="/api/dashboard")


@dashboard_bp.get("/metrics")
@jwt_required()
def dashboard_metrics():
    db = get_db()
    doctor_id = parse_object_id(get_jwt_identity(), "doctor_id")
    metrics = get_dashboard_metrics(db, doctor_id)
    return jsonify(metrics), 200


@dashboard_bp.get("/audit-logs")
@jwt_required()
def audit_logs():
    db = get_db()
    doctor_id = parse_object_id(get_jwt_identity(), "doctor_id")
    try:
        limit = int(request.args.get("limit", 50))
    except (TypeError, ValueError):
        return jsonify({"error": "limit must be a valid integer."}), 400
    limit = max(1, min(limit, 200))
    logs = [
        serialize_doc(doc)
        for doc in db.audit_logs.find({"doctor_id": doctor_id})
        .sort("created_at", DESCENDING)
        .limit(limit)
    ]
    return jsonify({"audit_logs": logs}), 200

