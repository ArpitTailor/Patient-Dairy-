from datetime import datetime, timezone
from app.utils.validators import clean_str, parse_iso_date


ALLOWED_APPOINTMENT_STATUSES = {"scheduled", "completed", "cancelled"}
ALLOWED_APPOINTMENT_TYPES = {"First Visit", "Follow-up", "Consultation", "Review"}


def build_appointment_doc(doctor_id, patient_doc: dict, data: dict) -> dict:
    """Validate and construct an appointment document."""
    date_raw = clean_str(data.get("appointment_date", ""), 40)
    if not date_raw:
        raise ValueError("Appointment date is required.")
    appt_dt = parse_iso_date(date_raw, "appointment_date")
    appt_date_str = appt_dt.date().isoformat()

    time_slot = clean_str(data.get("appointment_time", "10:00"), 20)
    appt_type = clean_str(data.get("appointment_type", "Consultation"), 40)
    if appt_type not in ALLOWED_APPOINTMENT_TYPES:
        appt_type = "Consultation"

    status = clean_str(data.get("status", "scheduled"), 20).lower()
    if status not in ALLOWED_APPOINTMENT_STATUSES:
        raise ValueError("Status must be scheduled, completed, or cancelled.")

    now = datetime.now(timezone.utc)
    return {
        "doctor_id": doctor_id,
        "patient_id": patient_doc["_id"],
        "patient_code": patient_doc.get("patient_id", ""),
        "patient_name": patient_doc.get("full_name", ""),
        "patient_phone": patient_doc.get("mobile_number", ""),
        "appointment_date": appt_date_str,
        "appointment_time": time_slot,
        "appointment_type": appt_type,
        "status": status,
        "reason": clean_str(data.get("reason", ""), 400),
        "notes": clean_str(data.get("notes", ""), 800),
        "follow_up_reminder": bool(data.get("follow_up_reminder", False)),
        "created_at": now,
        "updated_at": now,
    }

