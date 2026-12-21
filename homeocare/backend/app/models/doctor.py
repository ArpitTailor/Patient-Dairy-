from datetime import datetime, timezone
from werkzeug.security import generate_password_hash, check_password_hash
from app.utils.validators import clean_str, validate_email, validate_phone, serialize_doc


def build_doctor_doc(data: dict) -> dict:
    """Validate and construct a new doctor document."""
    full_name = clean_str(data.get("full_name"), 120)
    if not full_name:
        raise ValueError("Full name is required.")

    email = validate_email(data.get("email", ""))
    password = data.get("password", "")
    if not password or len(str(password)) < 8:
        raise ValueError("Password must be at least 8 characters long.")
    if len(str(password)) > 128:
        raise ValueError("Password cannot exceed 128 characters.")

    phone = validate_phone(data.get("phone", ""), required=False)
    now = datetime.now(timezone.utc)

    return {
        "full_name": full_name,
        "email": email,
        "password_hash": generate_password_hash(str(password)),
        "qualification": clean_str(data.get("qualification", "BHMS"), 120),
        "registration_number": clean_str(data.get("registration_number", ""), 80),
        "specialization": clean_str(data.get("specialization", "Classical Homeopathy"), 120),
        "clinic_name": clean_str(data.get("clinic_name", "HomeoCare Clinic"), 160),
        "clinic_address": clean_str(data.get("clinic_address", ""), 400),
        "clinic_phone": validate_phone(data.get("clinic_phone", phone), required=False),
        "phone": phone,
        "consultation_fee": clean_str(data.get("consultation_fee", ""), 40),
        "clinic_timings": clean_str(data.get("clinic_timings", "Mon–Sat, 9:30 AM – 7:00 PM"), 160),
        "is_active": True,
        "token_version": 0,
        "medicines_seeded": False,
        "created_at": now,
        "updated_at": now,
    }


def verify_doctor_password(doctor_doc: dict, password: str) -> bool:
    """Verify plaintext password against stored hash."""
    if not doctor_doc or not password:
        return False
    return check_password_hash(doctor_doc.get("password_hash", ""), str(password))


def public_doctor(doctor_doc: dict) -> dict:
    """Serialize doctor document without exposing sensitive internal fields."""
    serialized = serialize_doc(doctor_doc)
    if serialized:
        serialized.pop("password_hash", None)
        serialized.pop("token_version", None)
    return serialized

