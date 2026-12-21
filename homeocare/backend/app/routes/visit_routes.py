from datetime import datetime, timezone
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from pymongo import DESCENDING, ASCENDING

from app.config import get_db
from app.models import build_visit_doc
from app.services import sync_patient_visit_dates
from app.utils import (
    clean_str,
    parse_object_id,
    parse_iso_date,
    serialize_doc,
    log_audit,
    parse_pagination,
    build_pagination_meta,
)

visit_bp = Blueprint("visits", __name__, url_prefix="/api/visits")


@visit_bp.get("")
@jwt_required()
def list_visits():
    db = get_db()
    doctor_id = parse_object_id(get_jwt_identity(), "doctor_id")
    try:
        page, limit, skip = parse_pagination(request.args, default_limit=100, max_limit=500)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    query = {"doctor_id": doctor_id, "is_deleted": {"$ne": True}}

    if request.args.get("patient_id"):
        try:
            query["patient_id"] = parse_object_id(request.args.get("patient_id"), "patient_id")
        except ValueError as exc:
            return jsonify({"error": str(exc)}), 400

    total = db.visits.count_documents(query)
    visits = [
        serialize_doc(doc)
        for doc in db.visits.find(query)
        .sort("visit_date", DESCENDING)
        .skip(skip)
        .limit(limit)
    ]
    return jsonify(
        {"visits": visits, "pagination": build_pagination_meta(total, page, limit)}
    ), 200


@visit_bp.get("/patient/<patient_ref>")
@jwt_required()
def list_patient_visits(patient_ref):
    db = get_db()
    doctor_id = parse_object_id(get_jwt_identity(), "doctor_id")
    try:
        patient_id = parse_object_id(patient_ref, "patient_id")
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    patient = db.patients.find_one(
        {"_id": patient_id, "doctor_id": doctor_id, "is_deleted": {"$ne": True}}
    )
    if not patient:
        return jsonify({"error": "Patient not found or unauthorized."}), 404

    visits = [
        serialize_doc(doc)
        for doc in db.visits.find(
            {"doctor_id": doctor_id, "patient_id": patient_id, "is_deleted": {"$ne": True}}
        ).sort("visit_date", ASCENDING)
    ]
    return jsonify(
        {
            "patient": serialize_doc(patient),
            "visits": visits,
        }
    ), 200


@visit_bp.post("")
@jwt_required()
def create_visit():
    db = get_db()
    doctor_id = parse_object_id(get_jwt_identity(), "doctor_id")
    data = request.get_json(silent=True) or {}

    try:
        patient_id = parse_object_id(data.get("patient_id"), "patient_id")
        patient = db.patients.find_one(
            {"_id": patient_id, "doctor_id": doctor_id, "is_deleted": {"$ne": True}}
        )
        if not patient:
            return jsonify({"error": "Patient not found or unauthorized."}), 404

        visit_doc = build_visit_doc(db, doctor_id, patient, data)
        result = db.visits.insert_one(visit_doc)
        visit_doc["_id"] = result.inserted_id

        # Recompute latest_visit_date & previous_visit_date without altering registration_date
        sync_patient_visit_dates(db, doctor_id, patient_id)

        action = (
            "VISIT_CREATED_HISTORICAL_CORRECTION"
            if visit_doc["is_historical_correction"]
            else "VISIT_CREATED"
        )
        log_audit(
            db,
            doctor_id,
            action,
            "visit",
            result.inserted_id,
            {
                "patient_id": patient.get("patient_id"),
                "visit_number": visit_doc["visit_number"],
                "visit_date": visit_doc["visit_date"].isoformat(),
                "is_historical_correction": visit_doc["is_historical_correction"],
                "correction_reason": visit_doc["correction_reason"],
            },
            severity="warning" if visit_doc["is_historical_correction"] else "info",
        )

        updated_patient = db.patients.find_one({"_id": patient_id, "doctor_id": doctor_id})
        return jsonify(
            {
                "message": "Consultation visit recorded successfully.",
                "visit": serialize_doc(visit_doc),
                "patient": serialize_doc(updated_patient),
            }
        ), 201
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@visit_bp.put("/<visit_id>")
@jwt_required()
def update_visit(visit_id):
    db = get_db()
    doctor_id = parse_object_id(get_jwt_identity(), "doctor_id")
    try:
        visit_obj_id = parse_object_id(visit_id, "visit_id")
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    existing = db.visits.find_one(
        {"_id": visit_obj_id, "doctor_id": doctor_id, "is_deleted": {"$ne": True}}
    )
    if not existing:
        return jsonify({"error": "Visit record not found or unauthorized."}), 404

    data = request.get_json(silent=True) or {}
    now = datetime.now(timezone.utc)
    updates = {"updated_at": now}

    try:
        for field, max_len in [
            ("chief_complaint", 1000),
            ("symptoms_update", 2000),
            ("observation_notes", 2000),
            ("follow_up_plan", 1000),
            ("visit_type", 40),
        ]:
            if field in data:
                val = clean_str(data.get(field, ""), max_len)
                if field == "chief_complaint" and not val:
                    raise ValueError("Chief complaint cannot be empty.")
                updates[field] = val

        if "next_follow_up_date" in data:
            f_raw = clean_str(data.get("next_follow_up_date", ""), 30)
            updates["next_follow_up_date"] = (
                parse_iso_date(f_raw, "next_follow_up_date").date().isoformat()
                if f_raw
                else ""
            )

        if isinstance(data.get("vital_signs"), dict):
            vitals = data["vital_signs"]
            updates["vital_signs"] = {
                "blood_pressure": clean_str(vitals.get("blood_pressure", ""), 30),
                "pulse": clean_str(vitals.get("pulse", ""), 30),
                "temperature": clean_str(vitals.get("temperature", ""), 30),
                "weight": clean_str(vitals.get("weight", ""), 30),
            }

        # Historical visit date correction requires explicit authorization flag + reason
        push_ops = {}
        if data.get("authorized_date_correction") and data.get("visit_date"):
            reason = clean_str(data.get("correction_reason", ""), 400)
            if not reason:
                raise ValueError("Correction reason is required to modify an existing visit date.")
            new_visit_date = parse_iso_date(data.get("visit_date"), "visit_date")
            old_visit_date = existing.get("visit_date")
            updates["visit_date"] = new_visit_date
            updates["is_historical_correction"] = True
            updates["correction_reason"] = reason
            push_ops["date_correction_history"] = {
                "old_date": old_visit_date,
                "new_date": new_visit_date,
                "reason": reason,
                "corrected_at": now,
            }

        update_doc = {"$set": updates}
        if push_ops:
            update_doc["$push"] = push_ops

        db.visits.update_one({"_id": visit_obj_id, "doctor_id": doctor_id}, update_doc)
        if "visit_date" in updates:
            sync_patient_visit_dates(db, doctor_id, existing["patient_id"])
            log_audit(
                db,
                doctor_id,
                "VISIT_DATE_AUTHORIZED_CORRECTION",
                "visit",
                visit_obj_id,
                {
                    "patient_code": existing.get("patient_code"),
                    "old_date": existing.get("visit_date").isoformat()
                    if existing.get("visit_date")
                    else None,
                    "new_date": updates["visit_date"].isoformat(),
                    "reason": updates["correction_reason"],
                },
                severity="warning",
            )
        else:
            log_audit(
                db,
                doctor_id,
                "VISIT_NOTES_UPDATED",
                "visit",
                visit_obj_id,
                {"patient_code": existing.get("patient_code")},
            )

        updated = db.visits.find_one({"_id": visit_obj_id, "doctor_id": doctor_id})
        return jsonify(
            {
                "message": "Consultation visit updated successfully.",
                "visit": serialize_doc(updated),
            }
        ), 200
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

