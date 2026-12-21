from datetime import datetime, timezone
from app.utils.counters import next_sequence
from app.utils.validators import clean_str, parse_iso_date


def build_visit_doc(db, doctor_id, patient_doc: dict, data: dict) -> dict:
    """
    Build a new consultation visit document for the separate `visits` collection.
    Automatically assigns current UTC date from backend unless an authorized historical
    correction is explicitly requested with a reason.
    """
    patient_id = patient_doc["_id"]
    now = datetime.now(timezone.utc)

    is_historical = bool(data.get("is_historical_correction", False))
    correction_reason = clean_str(data.get("correction_reason", ""), 400)

    if is_historical and data.get("visit_date"):
        if not correction_reason:
            raise ValueError(
                "A reason is required when entering an authorized historical visit date."
            )
        visit_date = parse_iso_date(data.get("visit_date"), "visit_date")
    else:
        visit_date = now
        is_historical = False
        correction_reason = ""

    chief_complaint = clean_str(data.get("chief_complaint", ""), 1000)
    if not chief_complaint:
        raise ValueError("Chief complaint / consultation reason is required.")

    existing_count = db.visits.count_documents(
        {"doctor_id": doctor_id, "patient_id": patient_id, "is_deleted": {"$ne": True}}
    )
    visit_number = next_sequence(
        db,
        doctor_id,
        f"visit_num:{patient_id}",
        initial_value=0,
        seed_fn=lambda: existing_count,
    )

    follow_up_raw = clean_str(data.get("next_follow_up_date", ""), 30)
    next_follow_up_date = (
        parse_iso_date(follow_up_raw, "next_follow_up_date").date().isoformat()
        if follow_up_raw
        else ""
    )

    vitals_raw = data.get("vital_signs") if isinstance(data.get("vital_signs"), dict) else {}
    vital_signs = {
        "blood_pressure": clean_str(vitals_raw.get("blood_pressure", ""), 30),
        "pulse": clean_str(vitals_raw.get("pulse", ""), 30),
        "temperature": clean_str(vitals_raw.get("temperature", ""), 30),
        "weight": clean_str(vitals_raw.get("weight", ""), 30),
    }

    return {
        "doctor_id": doctor_id,
        "patient_id": patient_id,
        "patient_code": patient_doc.get("patient_id", ""),
        "visit_number": visit_number,
        "visit_date": visit_date,
        "visit_type": clean_str(data.get("visit_type", "Follow-up" if existing_count > 0 else "First Visit"), 40),
        "chief_complaint": chief_complaint,
        "symptoms_update": clean_str(data.get("symptoms_update", ""), 2000),
        "observation_notes": clean_str(data.get("observation_notes", ""), 2000),
        "follow_up_plan": clean_str(data.get("follow_up_plan", ""), 1000),
        "next_follow_up_date": next_follow_up_date,
        "vital_signs": vital_signs,
        "is_historical_correction": is_historical,
        "correction_reason": correction_reason,
        "date_correction_history": [],
        "is_deleted": False,
        "created_at": now,
        "updated_at": now,
    }

