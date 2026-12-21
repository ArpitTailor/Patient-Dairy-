from datetime import datetime, timezone
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from pymongo import DESCENDING

from app.config import get_db
from app.models import build_case_taking_doc
from app.utils import parse_object_id, serialize_doc, log_audit

case_taking_bp = Blueprint("case_takings", __name__, url_prefix="/api/case-takings")


@case_taking_bp.get("/patient/<patient_ref>")
@jwt_required()
def list_patient_cases(patient_ref):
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

    records = [
        serialize_doc(doc)
        for doc in db.case_takings.find(
            {"doctor_id": doctor_id, "patient_id": patient_id, "is_deleted": {"$ne": True}}
        ).sort("created_at", DESCENDING)
    ]
    return jsonify({"case_takings": records}), 200


@case_taking_bp.post("")
@jwt_required()
def create_case_taking():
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

        doc = build_case_taking_doc(doctor_id, patient_id, data)
        result = db.case_takings.insert_one(doc)
        doc["_id"] = result.inserted_id

        log_audit(
            db,
            doctor_id,
            "CASE_TAKING_CREATED",
            "case_taking",
            result.inserted_id,
            {
                "patient_id": patient.get("patient_id"),
                "main_complaint": doc["basic_complaints"]["main_complaint"][:100],
            },
        )
        return jsonify(
            {
                "message": "Case-taking clinical record saved.",
                "case_taking": serialize_doc(doc),
            }
        ), 201
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@case_taking_bp.put("/<case_id>")
@jwt_required()
def update_case_taking(case_id):
    db = get_db()
    doctor_id = parse_object_id(get_jwt_identity(), "doctor_id")
    try:
        case_obj_id = parse_object_id(case_id, "case_taking_id")
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    existing = db.case_takings.find_one(
        {"_id": case_obj_id, "doctor_id": doctor_id, "is_deleted": {"$ne": True}}
    )
    if not existing:
        return jsonify({"error": "Case-taking record not found or unauthorized."}), 404

    data = request.get_json(silent=True) or {}
    try:
        rebuilt = build_case_taking_doc(doctor_id, existing["patient_id"], data)
        rebuilt["created_at"] = existing["created_at"]
        rebuilt["updated_at"] = datetime.now(timezone.utc)

        db.case_takings.update_one(
            {"_id": case_obj_id, "doctor_id": doctor_id},
            {"$set": rebuilt},
        )
        updated = db.case_takings.find_one({"_id": case_obj_id, "doctor_id": doctor_id})

        log_audit(
            db,
            doctor_id,
            "CASE_TAKING_UPDATED",
            "case_taking",
            case_obj_id,
            {"record_title": rebuilt["record_title"]},
        )
        return jsonify(
            {
                "message": "Case-taking clinical record updated.",
                "case_taking": serialize_doc(updated),
            }
        ), 200
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@case_taking_bp.delete("/<case_id>")
@jwt_required()
def delete_case_taking(case_id):
    db = get_db()
    doctor_id = parse_object_id(get_jwt_identity(), "doctor_id")
    try:
        case_obj_id = parse_object_id(case_id, "case_taking_id")
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    existing = db.case_takings.find_one(
        {"_id": case_obj_id, "doctor_id": doctor_id, "is_deleted": {"$ne": True}}
    )
    if not existing:
        return jsonify({"error": "Case-taking record not found or unauthorized."}), 404

    now = datetime.now(timezone.utc)
    db.case_takings.update_one(
        {"_id": case_obj_id, "doctor_id": doctor_id},
        {"$set": {"is_deleted": True, "deleted_at": now, "updated_at": now}},
    )
    log_audit(db, doctor_id, "CASE_TAKING_ARCHIVED", "case_taking", case_obj_id, severity="warning")
    return jsonify({"message": "Case-taking record deleted."}), 200

