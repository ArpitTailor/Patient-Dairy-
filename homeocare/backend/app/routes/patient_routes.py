import re
from datetime import datetime, timezone
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from pymongo import DESCENDING
from pymongo.errors import DuplicateKeyError

from app.config import get_db
from app.models import build_patient_doc, build_patient_update
from app.services import get_full_patient_profile
from app.utils import (
    clean_str,
    parse_object_id,
    serialize_doc,
    log_audit,
    parse_pagination,
    build_pagination_meta,
)

patient_bp = Blueprint("patients", __name__, url_prefix="/api/patients")


@patient_bp.get("")
@jwt_required()
def list_patients():
    db = get_db()
    doctor_id = parse_object_id(get_jwt_identity(), "doctor_id")

    q = clean_str(request.args.get("q", ""), 120)
    filter_type = clean_str(request.args.get("filter", ""), 30).lower()

    try:
        page, limit, skip = parse_pagination(request.args, default_limit=100, max_limit=500)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    query = {"doctor_id": doctor_id, "is_deleted": {"$ne": True}}
    if q:
        escaped = re.escape(q)
        regex = {"$regex": escaped, "$options": "i"}
        query["$or"] = [
            {"full_name": regex},
            {"mobile_number": regex},
            {"patient_id": regex},
            {"email": regex},
        ]

    if filter_type == "returning":
        query["visit_count"] = {"$gt": 1}
    elif filter_type == "new":
        query["visit_count"] = {"$lte": 1}

    total = db.patients.count_documents(query)
    patients = [
        serialize_doc(doc)
        for doc in db.patients.find(query)
        .sort("updated_at", DESCENDING)
        .skip(skip)
        .limit(limit)
    ]
    return jsonify(
        {
            "patients": patients,
            "total": total,
            "pagination": build_pagination_meta(total, page, limit),
        }
    ), 200


@patient_bp.post("")
@jwt_required()
def create_patient():
    db = get_db()
    doctor_id = parse_object_id(get_jwt_identity(), "doctor_id")
    data = request.get_json(silent=True) or {}

    try:
        patient_doc = build_patient_doc(db, doctor_id, data)
        result = db.patients.insert_one(patient_doc)
        patient_doc["_id"] = result.inserted_id

        log_audit(
            db,
            doctor_id,
            "PATIENT_CREATED",
            "patient",
            result.inserted_id,
            {
                "patient_id": patient_doc["patient_id"],
                "full_name": patient_doc["full_name"],
            },
        )
        return jsonify(
            {
                "message": "Patient registered successfully.",
                "patient": serialize_doc(patient_doc),
            }
        ), 201
    except DuplicateKeyError:
        return jsonify({"error": "A patient with this Patient ID already exists."}), 409
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@patient_bp.get("/<patient_ref>")
@jwt_required()
def get_patient(patient_ref):
    db = get_db()
    doctor_id = parse_object_id(get_jwt_identity(), "doctor_id")

    try:
        patient_obj_id = parse_object_id(patient_ref, "patient_id")
        profile = get_full_patient_profile(db, doctor_id, patient_obj_id)
    except ValueError:
        doc = db.patients.find_one(
            {
                "doctor_id": doctor_id,
                "patient_id": clean_str(patient_ref, 30).upper(),
                "is_deleted": {"$ne": True},
            }
        )
        profile = get_full_patient_profile(db, doctor_id, doc["_id"]) if doc else None

    if not profile:
        return jsonify({"error": "Patient not found or unauthorized."}), 404
    return jsonify(profile), 200


@patient_bp.put("/<patient_ref>")
@jwt_required()
def update_patient(patient_ref):
    db = get_db()
    doctor_id = parse_object_id(get_jwt_identity(), "doctor_id")

    try:
        patient_obj_id = parse_object_id(patient_ref, "patient_id")
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    existing = db.patients.find_one(
        {"_id": patient_obj_id, "doctor_id": doctor_id, "is_deleted": {"$ne": True}}
    )
    if not existing:
        return jsonify({"error": "Patient not found or unauthorized."}), 404

    data = request.get_json(silent=True) or {}
    try:
        updates = build_patient_update(data)
        db.patients.update_one(
            {"_id": patient_obj_id, "doctor_id": doctor_id, "is_deleted": {"$ne": True}},
            {"$set": updates},
        )
        updated = db.patients.find_one(
            {"_id": patient_obj_id, "doctor_id": doctor_id, "is_deleted": {"$ne": True}}
        )

        log_audit(
            db,
            doctor_id,
            "PATIENT_UPDATED",
            "patient",
            patient_obj_id,
            {
                "patient_id": existing.get("patient_id"),
                "updated_fields": [k for k in updates.keys() if k != "updated_at"],
            },
        )
        return jsonify(
            {
                "message": "Patient details updated successfully.",
                "patient": serialize_doc(updated),
            }
        ), 200
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@patient_bp.delete("/<patient_ref>")
@jwt_required()
def delete_patient(patient_ref):
    db = get_db()
    doctor_id = parse_object_id(get_jwt_identity(), "doctor_id")

    try:
        patient_obj_id = parse_object_id(patient_ref, "patient_id")
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    existing = db.patients.find_one(
        {"_id": patient_obj_id, "doctor_id": doctor_id, "is_deleted": {"$ne": True}}
    )
    if not existing:
        return jsonify({"error": "Patient not found or unauthorized."}), 404

    # Soft-delete patient and related clinical records to preserve medical audit retention
    now = datetime.now(timezone.utc)
    soft_del = {"$set": {"is_deleted": True, "deleted_at": now, "updated_at": now}}
    scope = {"doctor_id": doctor_id, "patient_id": patient_obj_id}
    db.case_takings.update_many(scope, soft_del)
    db.visits.update_many(scope, soft_del)
    db.prescriptions.update_many(scope, soft_del)
    db.appointments.update_many(scope, soft_del)
    db.patients.update_one(
        {"_id": patient_obj_id, "doctor_id": doctor_id},
        soft_del,
    )

    log_audit(
        db,
        doctor_id,
        "PATIENT_ARCHIVED",
        "patient",
        patient_obj_id,
        {
            "patient_id": existing.get("patient_id"),
            "full_name": existing.get("full_name"),
        },
        severity="warning",
    )
    return jsonify({"message": "Patient and associated records archived successfully."}), 200

