from datetime import datetime, timezone
from flask import request
from app.utils.validators import clean_str


def log_audit(
    db,
    doctor_id,
    action: str,
    entity_type: str,
    entity_id=None,
    details=None,
    severity: str = "info",
):
    """Record an immutable audit log entry in MongoDB."""
    ip_addr = ""
    user_agent = ""
    try:
        ip_addr = request.headers.get("X-Forwarded-For", request.remote_addr or "")
        user_agent = clean_str(request.headers.get("User-Agent", ""), 300)
    except RuntimeError:
        pass

    entry = {
        "doctor_id": doctor_id,
        "action": clean_str(action, 100),
        "entity_type": clean_str(entity_type, 60),
        "entity_id": str(entity_id) if entity_id is not None else None,
        "details": details or {},
        "severity": severity,
        "ip_address": clean_str(ip_addr, 100),
        "user_agent": user_agent,
        "created_at": datetime.now(timezone.utc),
    }
    db.audit_logs.insert_one(entry)
    return entry

