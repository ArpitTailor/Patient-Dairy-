import re
from datetime import datetime, timezone
from flask import Blueprint, request, jsonify, send_file
from flask_jwt_extended import jwt_required, get_jwt_identity
from pymongo import DESCENDING, ASCENDING

from app.config import get_db
from app.models import (
    build_prescription_doc,
    validate_medicine_items,
    seed_doctor_medicines,
)
from app.services import generate_prescription_pdf
from app.utils import (
    clean_str,
    parse_object_id,
    parse_iso_date,
    serialize_doc,
    log_audit,
    parse_pagination,
    build_pagination_meta,
)

prescription_bp = Blueprint("prescriptions", __name__, url_prefix="/api/prescriptions")
medicine_bp = Blueprint("medicines", __name__, url_prefix="/api/medicines")


@prescription_bp.get("")
@jwt_required()
def list_prescriptions():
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

    if request.args.get("visit_id"):
        try:
            query["visit_id"] = parse_object_id(request.args.get("visit_id"), "visit_id")
        except ValueError as exc:
            return jsonify({"error": str(exc)}), 400

    total = db.prescriptions.count_documents(query)
    docs = list(
        db.prescriptions.find(query)
        .sort("prescription_date", DESCENDING)
        .skip(skip)
        .limit(limit)
    )
    patient_ids = list({d["patient_id"] for d in docs if d.get("patient_id")})
    patients_map = {
        p["_id"]: p
        for p in db.patients.find(
            {"_id": {"$in": patient_ids}, "doctor_id": doctor_id, "is_deleted": {"$ne": True}}
        )
    }

    enriched = []
    for doc in docs:
        item = serialize_doc(doc)
        patient = patients_map.get(doc.get("patient_id"))
        if patient:
            item["patient_name"] = patient.get("full_name")
            item["patient_phone"] = patient.get("mobile_number")
        enriched.append(item)

    return jsonify(
        {
            "prescriptions": enriched,
            "pagination": build_pagination_meta(total, page, limit),
        }
    ), 200


@prescription_bp.post("")
@jwt_required()
def create_prescription():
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

        rx_doc = build_prescription_doc(doctor_id, patient, data)
        if rx_doc.get("visit_id"):
            visit = db.visits.find_one(
                {
                    "_id": rx_doc["visit_id"],
                    "doctor_id": doctor_id,
                    "patient_id": patient_id,
                    "is_deleted": {"$ne": True},
                }
            )
            if not visit:
                return jsonify({"error": "Linked consultation visit not found."}), 404

        result = db.prescriptions.insert_one(rx_doc)
        rx_doc["_id"] = result.inserted_id

        log_audit(
            db,
            doctor_id,
            "PRESCRIPTION_CREATED",
            "prescription",
            result.inserted_id,
            {
                "patient_id": patient.get("patient_id"),
                "medicine_count": len(rx_doc["medicines"]),
                "follow_up_date": rx_doc.get("follow_up_date", ""),
            },
        )
        serialized = serialize_doc(rx_doc)
        serialized["patient_name"] = patient.get("full_name")
        return jsonify(
            {
                "message": "Prescription saved successfully.",
                "prescription": serialized,
            }
        ), 201
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@prescription_bp.get("/<rx_id>")
@jwt_required()
def get_prescription(rx_id):
    db = get_db()
    doctor_id = parse_object_id(get_jwt_identity(), "doctor_id")
    try:
        rx_obj_id = parse_object_id(rx_id, "prescription_id")
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    rx = db.prescriptions.find_one(
        {"_id": rx_obj_id, "doctor_id": doctor_id, "is_deleted": {"$ne": True}}
    )
    if not rx:
        return jsonify({"error": "Prescription not found or unauthorized."}), 404

    patient = db.patients.find_one(
        {"_id": rx["patient_id"], "doctor_id": doctor_id, "is_deleted": {"$ne": True}}
    )
    doctor = db.doctors.find_one({"_id": doctor_id})
    visit = (
        db.visits.find_one(
            {"_id": rx["visit_id"], "doctor_id": doctor_id, "is_deleted": {"$ne": True}}
        )
        if rx.get("visit_id")
        else None
    )

    result = serialize_doc(rx)
    result["patient"] = serialize_doc(patient) if patient else None
    result["visit"] = serialize_doc(visit) if visit else None
    if doctor:
        doc_pub = serialize_doc(doctor)
        doc_pub.pop("password_hash", None)
        result["doctor"] = doc_pub

    return jsonify({"prescription": result}), 200


@prescription_bp.put("/<rx_id>")
@jwt_required()
def update_prescription(rx_id):
    db = get_db()
    doctor_id = parse_object_id(get_jwt_identity(), "doctor_id")
    try:
        rx_obj_id = parse_object_id(rx_id, "prescription_id")
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    existing = db.prescriptions.find_one(
        {"_id": rx_obj_id, "doctor_id": doctor_id, "is_deleted": {"$ne": True}}
    )
    if not existing:
        return jsonify({"error": "Prescription not found or unauthorized."}), 404

    data = request.get_json(silent=True) or {}
    try:
        updates = {"updated_at": datetime.now(timezone.utc)}
        if "medicines" in data:
            updates["medicines"] = validate_medicine_items(data.get("medicines"))
        if "complaints_summary" in data:
            updates["complaints_summary"] = clean_str(data.get("complaints_summary", ""), 600)
        if "doctor_notes" in data:
            updates["doctor_notes"] = clean_str(data.get("doctor_notes", ""), 1500)
        if "follow_up_date" in data:
            f_raw = clean_str(data.get("follow_up_date", ""), 40)
            updates["follow_up_date"] = (
                parse_iso_date(f_raw, "follow_up_date").date().isoformat() if f_raw else ""
            )

        db.prescriptions.update_one(
            {"_id": rx_obj_id, "doctor_id": doctor_id, "is_deleted": {"$ne": True}},
            {"$set": updates},
        )
        updated = db.prescriptions.find_one(
            {"_id": rx_obj_id, "doctor_id": doctor_id, "is_deleted": {"$ne": True}}
        )
        log_audit(db, doctor_id, "PRESCRIPTION_UPDATED", "prescription", rx_obj_id)
        return jsonify(
            {
                "message": "Prescription updated successfully.",
                "prescription": serialize_doc(updated),
            }
        ), 200
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@prescription_bp.delete("/<rx_id>")
@jwt_required()
def delete_prescription(rx_id):
    db = get_db()
    doctor_id = parse_object_id(get_jwt_identity(), "doctor_id")
    try:
        rx_obj_id = parse_object_id(rx_id, "prescription_id")
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    existing = db.prescriptions.find_one(
        {"_id": rx_obj_id, "doctor_id": doctor_id, "is_deleted": {"$ne": True}}
    )
    if not existing:
        return jsonify({"error": "Prescription not found or unauthorized."}), 404

    now = datetime.now(timezone.utc)
    db.prescriptions.update_one(
        {"_id": rx_obj_id, "doctor_id": doctor_id},
        {"$set": {"is_deleted": True, "deleted_at": now, "updated_at": now}},
    )
    log_audit(db, doctor_id, "PRESCRIPTION_ARCHIVED", "prescription", rx_obj_id, severity="warning")
    return jsonify({"message": "Prescription deleted."}), 200


@prescription_bp.get("/<rx_id>/pdf")
@jwt_required()
def download_prescription_pdf(rx_id):
    db = get_db()
    doctor_id = parse_object_id(get_jwt_identity(), "doctor_id")
    try:
        rx_obj_id = parse_object_id(rx_id, "prescription_id")
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    rx = db.prescriptions.find_one(
        {"_id": rx_obj_id, "doctor_id": doctor_id, "is_deleted": {"$ne": True}}
    )
    if not rx:
        return jsonify({"error": "Prescription not found or unauthorized."}), 404

    doctor = db.doctors.find_one({"_id": doctor_id})
    patient = db.patients.find_one(
        {"_id": rx["patient_id"], "doctor_id": doctor_id, "is_deleted": {"$ne": True}}
    )
    if not doctor or not patient:
        return jsonify({"error": "Associated doctor or patient record not found."}), 404

    visit = (
        db.visits.find_one(
            {"_id": rx["visit_id"], "doctor_id": doctor_id, "is_deleted": {"$ne": True}}
        )
        if rx.get("visit_id")
        else None
    )

    pdf_buffer = generate_prescription_pdf(doctor, patient, rx, visit)
    log_audit(
        db,
        doctor_id,
        "PRESCRIPTION_PDF_EXPORTED",
        "prescription",
        rx_obj_id,
        {"patient_id": patient.get("patient_id")},
    )
    filename = f"HomeoCare_Rx_{patient.get('patient_id', 'patient')}_{str(rx_obj_id)[-6:]}.pdf"
    return send_file(
        pdf_buffer,
        mimetype="application/pdf",
        as_attachment=True,
        download_name=filename,
    )


# --- Searchable Homeopathic Medicine Catalogue ---

@medicine_bp.get("")
@jwt_required()
def list_medicines():
    db = get_db()
    doctor_id = parse_object_id(get_jwt_identity(), "doctor_id")

    try:
        page, limit, skip = parse_pagination(request.args, default_limit=200, max_limit=500)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    # Seeds starter catalogue once per doctor (won't resurrect if doctor deletes all)
    seed_doctor_medicines(db, doctor_id)

    q = clean_str(request.args.get("q", ""), 120)
    med_type = clean_str(request.args.get("medicine_type", ""), 80)

    query = {"doctor_id": doctor_id}
    if q:
        regex = {"$regex": re.escape(q), "$options": "i"}
        query["$or"] = [{"name": regex}, {"category": regex}, {"default_potency": regex}]
    if med_type:
        query["medicine_type"] = med_type

    total = db.medicines.count_documents(query)
    medicines = [
        serialize_doc(doc)
        for doc in db.medicines.find(query)
        .sort("name", ASCENDING)
        .skip(skip)
        .limit(limit)
    ]
    return jsonify(
        {
            "medicines": medicines,
            "pagination": build_pagination_meta(total, page, limit),
        }
    ), 200


@medicine_bp.post("")
@jwt_required()
def add_medicine():
    db = get_db()
    doctor_id = parse_object_id(get_jwt_identity(), "doctor_id")
    data = request.get_json(silent=True) or {}

    name = clean_str(data.get("name", ""), 140)
    if not name:
        return jsonify({"error": "Medicine name is required."}), 400

    now = datetime.now(timezone.utc)
    doc = {
        "doctor_id": doctor_id,
        "name": name,
        "medicine_type": clean_str(data.get("medicine_type", "Dilution"), 80),
        "default_potency": clean_str(data.get("default_potency", "30C"), 40),
        "category": clean_str(data.get("category", "General"), 100),
        "notes": clean_str(data.get("notes", ""), 500),
        "created_at": now,
        "updated_at": now,
    }
    res = db.medicines.insert_one(doc)
    doc["_id"] = res.inserted_id
    log_audit(db, doctor_id, "MEDICINE_CATALOGUE_ADDED", "medicine", res.inserted_id, {"name": name})
    return jsonify({"message": "Medicine added to catalogue.", "medicine": serialize_doc(doc)}), 201


@medicine_bp.put("/<med_id>")
@jwt_required()
def update_medicine(med_id):
    db = get_db()
    doctor_id = parse_object_id(get_jwt_identity(), "doctor_id")
    try:
        med_obj_id = parse_object_id(med_id, "medicine_id")
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    existing = db.medicines.find_one({"_id": med_obj_id, "doctor_id": doctor_id})
    if not existing:
        return jsonify({"error": "Medicine not found or unauthorized."}), 404

    data = request.get_json(silent=True) or {}
    updates = {"updated_at": datetime.now(timezone.utc)}
    for field, max_len in [
        ("name", 140),
        ("medicine_type", 80),
        ("default_potency", 40),
        ("category", 100),
        ("notes", 500),
    ]:
        if field in data:
            val = clean_str(data.get(field, ""), max_len)
            if field == "name" and not val:
                return jsonify({"error": "Medicine name cannot be empty."}), 400
            updates[field] = val

    db.medicines.update_one({"_id": med_obj_id, "doctor_id": doctor_id}, {"$set": updates})
    updated = db.medicines.find_one({"_id": med_obj_id, "doctor_id": doctor_id})
    return jsonify({"message": "Medicine updated.", "medicine": serialize_doc(updated)}), 200


@medicine_bp.delete("/<med_id>")
@jwt_required()
def delete_medicine(med_id):
    db = get_db()
    doctor_id = parse_object_id(get_jwt_identity(), "doctor_id")
    try:
        med_obj_id = parse_object_id(med_id, "medicine_id")
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    res = db.medicines.delete_one({"_id": med_obj_id, "doctor_id": doctor_id})
    if res.deleted_count == 0:
        return jsonify({"error": "Medicine not found or unauthorized."}), 404
    return jsonify({"message": "Medicine removed from catalogue."}), 200

