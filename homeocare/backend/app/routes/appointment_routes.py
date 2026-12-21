import re
from datetime import datetime, timezone
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from pymongo import ASCENDING

from app.config import get_db
from app.models import build_appointment_doc, ALLOWED_APPOINTMENT_STATUSES
from app.utils import (
    clean_str,
    parse_object_id,
    parse_iso_date,
    serialize_doc,
    log_audit,
    clinic_today_str,
    parse_pagination,
    build_pagination_meta,
)

appointment_bp = Blueprint("appointments", __name__, url_prefix="/api/appointments")


@appointment_bp.get("")
@jwt_required()
def list_appointments():
    db = get_db()
    doctor_id = parse_object_id(get_jwt_identity(), "doctor_id")
    today_str = clinic_today_str()

    try:
        page, limit, skip = parse_pagination(request.args, default_limit=200, max_limit=500)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    status = clean_str(request.args.get("status", ""), 30).lower()
    date_filter = clean_str(request.args.get("date", ""), 30)
    month_filter = clean_str(request.args.get("month", ""), 10)  # YYYY-MM

    query = {"doctor_id": doctor_id, "is_deleted": {"$ne": True}}
    if status and status in ALLOWED_APPOINTMENT_STATUSES:
        query["status"] = status

    if date_filter == "today":
        query["appointment_date"] = today_str
    elif date_filter == "upcoming":
        query["appointment_date"] = {"$gte": today_str}
        if "status" not in query:
            query["status"] = "scheduled"
    elif date_filter:
        query["appointment_date"] = date_filter
    elif month_filter:
        if not re.match(r"^\d{4}-\d{2}$", month_filter):
            return jsonify({"error": "Invalid month format. Expected YYYY-MM."}), 400
        query["appointment_date"] = {"$regex": f"^{re.escape(month_filter)}"}

    if request.args.get("patient_id"):
        try:
            query["patient_id"] = parse_object_id(request.args.get("patient_id"), "patient_id")
        except ValueError as exc:
            return jsonify({"error": str(exc)}), 400

    total = db.appointments.count_documents(query)
    appointments = [
        serialize_doc(doc)
        for doc in db.appointments.find(query)
        .sort([("appointment_date", ASCENDING), ("appointment_time", ASCENDING)])
        .skip(skip)
        .limit(limit)
    ]

    # Follow-up reminders from prescriptions with follow_up_date >= today (IST)
    rx_reminders = []
    rx_cursor = db.prescriptions.find(
        {
            "doctor_id": doctor_id,
            "is_deleted": {"$ne": True},
            "follow_up_date": {"$gte": today_str},
        }
    ).sort("follow_up_date", ASCENDING).limit(25)

    rx_list = list(rx_cursor)
    if rx_list:
        p_ids = list({r["patient_id"] for r in rx_list})
        p_map = {
            p["_id"]: p
            for p in db.patients.find(
                {"_id": {"$in": p_ids}, "doctor_id": doctor_id, "is_deleted": {"$ne": True}}
            )
        }
        for r in rx_list:
            p = p_map.get(r["patient_id"])
            if p:
                rx_reminders.append(
                    {
                        "id": str(r["_id"]),
                        "patient_id": str(p["_id"]),
                        "patient_code": p.get("patient_id"),
                        "patient_name": p.get("full_name"),
                        "patient_phone": p.get("mobile_number"),
                        "follow_up_date": r.get("follow_up_date"),
                        "source": "prescription",
                        "notes": r.get("doctor_notes", ""),
                    }
                )

    return jsonify(
        {
            "appointments": appointments,
            "follow_up_reminders": rx_reminders,
            "pagination": build_pagination_meta(total, page, limit),
        }
    ), 200


@appointment_bp.post("")
@jwt_required()
def create_appointment():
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

        appt_doc = build_appointment_doc(doctor_id, patient, data)
        res = db.appointments.insert_one(appt_doc)
        appt_doc["_id"] = res.inserted_id

        log_audit(
            db,
            doctor_id,
            "APPOINTMENT_CREATED",
            "appointment",
            res.inserted_id,
            {
                "patient_id": patient.get("patient_id"),
                "appointment_date": appt_doc["appointment_date"],
                "appointment_time": appt_doc["appointment_time"],
            },
        )
        return jsonify(
            {
                "message": "Appointment scheduled successfully.",
                "appointment": serialize_doc(appt_doc),
            }
        ), 201
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@appointment_bp.put("/<appt_id>")
@jwt_required()
def update_appointment(appt_id):
    db = get_db()
    doctor_id = parse_object_id(get_jwt_identity(), "doctor_id")
    try:
        appt_obj_id = parse_object_id(appt_id, "appointment_id")
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    existing = db.appointments.find_one(
        {"_id": appt_obj_id, "doctor_id": doctor_id, "is_deleted": {"$ne": True}}
    )
    if not existing:
        return jsonify({"error": "Appointment not found or unauthorized."}), 404

    data = request.get_json(silent=True) or {}
    updates = {"updated_at": datetime.now(timezone.utc)}

    try:
        if "status" in data:
            status = clean_str(data.get("status", ""), 20).lower()
            if status not in ALLOWED_APPOINTMENT_STATUSES:
                raise ValueError("Status must be scheduled, completed, or cancelled.")
            updates["status"] = status

        if "appointment_date" in data and data.get("appointment_date"):
            updates["appointment_date"] = parse_iso_date(
                data.get("appointment_date"), "appointment_date"
            ).date().isoformat()

        for field, max_len in [
            ("appointment_time", 20),
            ("appointment_type", 40),
            ("reason", 400),
            ("notes", 800),
        ]:
            if field in data:
                updates[field] = clean_str(data.get(field, ""), max_len)

        if "follow_up_reminder" in data:
            updates["follow_up_reminder"] = bool(data.get("follow_up_reminder"))

        db.appointments.update_one(
            {"_id": appt_obj_id, "doctor_id": doctor_id},
            {"$set": updates},
        )
        updated = db.appointments.find_one({"_id": appt_obj_id, "doctor_id": doctor_id})
        log_audit(
            db,
            doctor_id,
            "APPOINTMENT_UPDATED",
            "appointment",
            appt_obj_id,
            {"status": updates.get("status", existing.get("status"))},
        )
        return jsonify(
            {
                "message": "Appointment updated successfully.",
                "appointment": serialize_doc(updated),
            }
        ), 200
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@appointment_bp.delete("/<appt_id>")
@jwt_required()
def delete_appointment(appt_id):
    db = get_db()
    doctor_id = parse_object_id(get_jwt_identity(), "doctor_id")
    try:
        appt_obj_id = parse_object_id(appt_id, "appointment_id")
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    now = datetime.now(timezone.utc)
    res = db.appointments.update_one(
        {"_id": appt_obj_id, "doctor_id": doctor_id, "is_deleted": {"$ne": True}},
        {"$set": {"is_deleted": True, "deleted_at": now, "updated_at": now}},
    )
    if res.matched_count == 0:
        return jsonify({"error": "Appointment not found or unauthorized."}), 404
    log_audit(db, doctor_id, "APPOINTMENT_ARCHIVED", "appointment", appt_obj_id, severity="warning")
    return jsonify({"message": "Appointment deleted."}), 200

