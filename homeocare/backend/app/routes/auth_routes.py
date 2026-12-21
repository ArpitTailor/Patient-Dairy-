from datetime import datetime, timezone
from flask import Blueprint, request, jsonify
from flask_jwt_extended import (
    create_access_token,
    jwt_required,
    get_jwt_identity,
    get_jwt,
)
from werkzeug.security import generate_password_hash
from pymongo.errors import DuplicateKeyError

from app.config import get_db
from app.extensions import limiter
from app.models import (
    build_doctor_doc,
    verify_doctor_password,
    public_doctor,
    seed_doctor_medicines,
)
from app.utils import (
    clean_str,
    parse_object_id,
    validate_phone,
    log_audit,
)

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


@auth_bp.post("/register")
@limiter.limit("10 per minute")
def register():
    db = get_db()
    data = request.get_json(silent=True) or {}
    try:
        doctor_doc = build_doctor_doc(data)
        result = db.doctors.insert_one(doctor_doc)
        doctor_id = result.inserted_id
        doctor_doc["_id"] = doctor_id

        seed_doctor_medicines(db, doctor_id)
        log_audit(
            db,
            doctor_id,
            "DOCTOR_REGISTERED",
            "doctor",
            doctor_id,
            {"email": doctor_doc["email"], "clinic_name": doctor_doc["clinic_name"]},
        )

        access_token = create_access_token(
            identity=str(doctor_id),
            additional_claims={"tv": int(doctor_doc.get("token_version", 0))},
        )
        return jsonify(
            {
                "message": "Doctor account created successfully.",
                "access_token": access_token,
                "doctor": public_doctor(doctor_doc),
            }
        ), 201
    except DuplicateKeyError:
        return jsonify({"error": "An account with this email already exists."}), 409
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@auth_bp.post("/login")
@limiter.limit("20 per minute")
def login():
    db = get_db()
    data = request.get_json(silent=True) or {}
    email = clean_str(data.get("email", ""), 254).lower()
    password = data.get("password", "")

    if not email or not password:
        return jsonify({"error": "Email and password are required."}), 400

    doctor_doc = db.doctors.find_one({"email": email})
    if not doctor_doc or not verify_doctor_password(doctor_doc, password):
        return jsonify({"error": "Invalid email or password."}), 401

    if not doctor_doc.get("is_active", True):
        return jsonify({"error": "Doctor account is deactivated."}), 403

    doctor_id = doctor_doc["_id"]
    access_token = create_access_token(
        identity=str(doctor_id),
        additional_claims={"tv": int(doctor_doc.get("token_version", 0))},
    )
    log_audit(db, doctor_id, "DOCTOR_LOGIN", "doctor", doctor_id, {"email": email})

    return jsonify(
        {
            "message": "Login successful.",
            "access_token": access_token,
            "doctor": public_doctor(doctor_doc),
        }
    ), 200


@auth_bp.post("/logout")
@jwt_required()
def logout():
    db = get_db()
    jwt_payload = get_jwt()
    jti = jwt_payload.get("jti")
    exp_ts = jwt_payload.get("exp")
    doctor_id = parse_object_id(get_jwt_identity(), "doctor_id")

    expires_at = datetime.fromtimestamp(exp_ts, tz=timezone.utc)
    db.token_blocklist.update_one(
        {"jti": jti},
        {
            "$set": {
                "jti": jti,
                "doctor_id": doctor_id,
                "expires_at": expires_at,
                "revoked_at": datetime.now(timezone.utc),
            }
        },
        upsert=True,
    )
    log_audit(db, doctor_id, "DOCTOR_LOGOUT", "doctor", doctor_id)
    return jsonify({"message": "Logged out securely."}), 200


@auth_bp.get("/profile")
@jwt_required()
def get_profile():
    db = get_db()
    doctor_id = parse_object_id(get_jwt_identity(), "doctor_id")
    doctor_doc = db.doctors.find_one({"_id": doctor_id})
    if not doctor_doc:
        return jsonify({"error": "Doctor profile not found."}), 404
    return jsonify({"doctor": public_doctor(doctor_doc)}), 200


@auth_bp.put("/profile")
@jwt_required()
def update_profile():
    db = get_db()
    doctor_id = parse_object_id(get_jwt_identity(), "doctor_id")
    data = request.get_json(silent=True) or {}

    try:
        updates = {}
        for field, max_len in [
            ("full_name", 120),
            ("qualification", 120),
            ("registration_number", 80),
            ("specialization", 120),
            ("clinic_name", 160),
            ("clinic_address", 400),
            ("consultation_fee", 40),
            ("clinic_timings", 160),
        ]:
            if field in data:
                val = clean_str(data.get(field), max_len)
                if field == "full_name" and not val:
                    raise ValueError("Full name cannot be empty.")
                updates[field] = val

        if "phone" in data:
            updates["phone"] = validate_phone(data.get("phone", ""), required=False)
        if "clinic_phone" in data:
            updates["clinic_phone"] = validate_phone(data.get("clinic_phone", ""), required=False)

        updates["updated_at"] = datetime.now(timezone.utc)
        db.doctors.update_one({"_id": doctor_id}, {"$set": updates})
        doctor_doc = db.doctors.find_one({"_id": doctor_id})
        log_audit(
            db,
            doctor_id,
            "DOCTOR_PROFILE_UPDATED",
            "doctor",
            doctor_id,
            {"updated_fields": [k for k in updates.keys() if k != "updated_at"]},
        )
        return jsonify(
            {"message": "Profile updated successfully.", "doctor": public_doctor(doctor_doc)}
        ), 200
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@auth_bp.put("/change-password")
@jwt_required()
@limiter.limit("10 per minute")
def change_password():
    db = get_db()
    doctor_id = parse_object_id(get_jwt_identity(), "doctor_id")
    data = request.get_json(silent=True) or {}

    current_password = data.get("current_password", "")
    new_password = data.get("new_password", "")
    if not current_password or not new_password:
        return jsonify({"error": "Current and new passwords are required."}), 400
    if len(str(new_password)) < 8:
        return jsonify({"error": "New password must be at least 8 characters long."}), 400
    if len(str(new_password)) > 128:
        return jsonify({"error": "New password cannot exceed 128 characters."}), 400

    doctor_doc = db.doctors.find_one({"_id": doctor_id})
    if not doctor_doc or not verify_doctor_password(doctor_doc, current_password):
        return jsonify({"error": "Current password is incorrect."}), 401

    new_tv = int(doctor_doc.get("token_version", 0)) + 1
    db.doctors.update_one(
        {"_id": doctor_id},
        {
            "$set": {
                "password_hash": generate_password_hash(str(new_password)),
                "token_version": new_tv,
                "updated_at": datetime.now(timezone.utc),
            }
        },
    )
    fresh_token = create_access_token(
        identity=str(doctor_id),
        additional_claims={"tv": new_tv},
    )
    log_audit(db, doctor_id, "DOCTOR_PASSWORD_CHANGED", "doctor", doctor_id, severity="security")
    return jsonify(
        {
            "message": "Password changed successfully. Previous sessions have been revoked.",
            "access_token": fresh_token,
        }
    ), 200

