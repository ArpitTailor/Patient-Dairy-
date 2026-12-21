import re
from datetime import datetime, timezone
from app.utils.counters import next_sequence
from app.utils.validators import (
    clean_str,
    validate_email,
    validate_phone,
    parse_iso_date,
    calculate_age,
)


ALLOWED_GENDERS = {"Male", "Female", "Other", "Prefer not to say"}


def generate_patient_code(db, doctor_id) -> str:
    """Generate sequential unique Patient ID (e.g. PT-1001) using an atomic counter."""
    def _seed_max():
        cursor = db.patients.find(
            {"doctor_id": doctor_id, "patient_id": {"$regex": r"^PT-\d+$"}},
            {"patient_id": 1},
        )
        max_num = 1000
        for doc in cursor:
            match = re.match(r"^PT-(\d+)$", doc.get("patient_id", ""))
            if match:
                num = int(match.group(1))
                if num > max_num:
                    max_num = num
        return max_num

    seq = next_sequence(db, doctor_id, "patient_code", initial_value=1000, seed_fn=_seed_max)
    return f"PT-{seq}"


def build_patient_doc(db, doctor_id, data: dict) -> dict:
    """Validate and construct a new patient document."""
    full_name = clean_str(data.get("full_name"), 140)
    if not full_name:
        raise ValueError("Patient full name is required.")

    mobile_number = validate_phone(data.get("mobile_number", ""), required=True)
    email_raw = clean_str(data.get("email", ""), 254)
    email = validate_email(email_raw) if email_raw else ""

    gender = clean_str(data.get("gender", ""), 30)
    if gender and gender not in ALLOWED_GENDERS:
        raise ValueError("Gender must be Male, Female, Other, or Prefer not to say.")
    if not gender:
        raise ValueError("Gender is required.")

    dob_raw = clean_str(data.get("date_of_birth", ""), 30)
    dob_str = ""
    age = None
    if dob_raw:
        dob_dt = parse_iso_date(dob_raw, "date_of_birth")
        dob_str = dob_dt.date().isoformat()
        age = calculate_age(dob_str)
    elif data.get("age") not in (None, ""):
        try:
            age_val = int(data.get("age"))
            if age_val < 0 or age_val > 130:
                raise ValueError("Age must be between 0 and 130.")
            age = age_val
        except (TypeError, ValueError) as exc:
            raise ValueError("Age must be a valid number between 0 and 130.") from exc

    custom_pid = clean_str(data.get("patient_id", ""), 30).upper()
    patient_id = custom_pid if custom_pid else generate_patient_code(db, doctor_id)

    now = datetime.now(timezone.utc)
    # Registration date is backend-controlled by default and never overwritten on edits
    registration_date = now

    return {
        "doctor_id": doctor_id,
        "patient_id": patient_id,
        "full_name": full_name,
        "date_of_birth": dob_str,
        "age": age,
        "gender": gender,
        "mobile_number": mobile_number,
        "email": email,
        "address": clean_str(data.get("address", ""), 400),
        "occupation": clean_str(data.get("occupation", ""), 120),
        "emergency_contact": validate_phone(
            data.get("emergency_contact", ""), required=False
        ),
        "registration_date": registration_date,
        "latest_visit_date": None,
        "previous_visit_date": None,
        "visit_count": 0,
        "is_deleted": False,
        "created_at": now,
        "updated_at": now,
    }


def build_patient_update(data: dict) -> dict:
    """Build validated update fields for an existing patient. Never alters registration_date."""
    updates = {}

    if "full_name" in data:
        full_name = clean_str(data.get("full_name"), 140)
        if not full_name:
            raise ValueError("Patient full name cannot be empty.")
        updates["full_name"] = full_name

    if "mobile_number" in data:
        updates["mobile_number"] = validate_phone(data.get("mobile_number", ""), required=True)

    if "email" in data:
        email_raw = clean_str(data.get("email", ""), 254)
        updates["email"] = validate_email(email_raw) if email_raw else ""

    if "gender" in data:
        gender = clean_str(data.get("gender", ""), 30)
        if gender not in ALLOWED_GENDERS:
            raise ValueError("Gender must be Male, Female, Other, or Prefer not to say.")
        updates["gender"] = gender

    if "date_of_birth" in data:
        dob_raw = clean_str(data.get("date_of_birth", ""), 30)
        if dob_raw:
            dob_dt = parse_iso_date(dob_raw, "date_of_birth")
            dob_str = dob_dt.date().isoformat()
            updates["date_of_birth"] = dob_str
            updates["age"] = calculate_age(dob_str)
        else:
            updates["date_of_birth"] = ""
    elif "age" in data and data.get("age") not in (None, ""):
        try:
            age_val = int(data.get("age"))
            if age_val < 0 or age_val > 130:
                raise ValueError("Age must be between 0 and 130.")
            updates["age"] = age_val
        except (TypeError, ValueError) as exc:
            raise ValueError("Age must be a valid number between 0 and 130.") from exc

    for field, max_len in [("address", 400), ("occupation", 120)]:
        if field in data:
            updates[field] = clean_str(data.get(field, ""), max_len)

    if "emergency_contact" in data:
        updates["emergency_contact"] = validate_phone(
            data.get("emergency_contact", ""), required=False
        )

    updates["updated_at"] = datetime.now(timezone.utc)
    return updates

