import re
from datetime import datetime, date, timezone
from bson import ObjectId
from bson.errors import InvalidId


EMAIL_REGEX = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")
PHONE_REGEX = re.compile(r"^\+?[0-9\s\-]{7,18}$")


def clean_str(value, max_len: int = 2000) -> str:
    """Normalize and sanitize string input."""
    if value is None:
        return ""
    text = str(value).replace("\x00", "").strip()
    if len(text) > max_len:
        text = text[:max_len]
    return text


def parse_object_id(value, field_name: str = "id") -> ObjectId:
    """Validate and convert string to MongoDB ObjectId."""
    if isinstance(value, ObjectId):
        return value
    try:
        return ObjectId(str(value))
    except (InvalidId, TypeError) as exc:
        raise ValueError(f"Invalid {field_name}: must be a valid ObjectId.") from exc


def validate_email(email: str) -> str:
    """Validate email format and return lowercased address."""
    cleaned = clean_str(email, 254).lower()
    if not cleaned or not EMAIL_REGEX.match(cleaned):
        raise ValueError("Please provide a valid email address.")
    return cleaned


def validate_phone(phone: str, required: bool = True) -> str:
    """Validate phone number format."""
    cleaned = clean_str(phone, 20)
    if not cleaned:
        if required:
            raise ValueError("Mobile number is required.")
        return ""
    if not PHONE_REGEX.match(cleaned):
        raise ValueError("Please provide a valid mobile number (7-18 digits).")
    return cleaned


def parse_iso_date(date_val, field_name: str = "date") -> datetime:
    """Parse YYYY-MM-DD or ISO-8601 string into a timezone-aware UTC datetime."""
    if isinstance(date_val, datetime):
        return date_val if date_val.tzinfo else date_val.replace(tzinfo=timezone.utc)
    if isinstance(date_val, date):
        return datetime(date_val.year, date_val.month, date_val.day, tzinfo=timezone.utc)
    cleaned = clean_str(date_val, 50)
    if not cleaned:
        raise ValueError(f"{field_name} is required.")
    try:
        if len(cleaned) == 10:
            dt = datetime.strptime(cleaned, "%Y-%m-%d")
            return dt.replace(tzinfo=timezone.utc)
        cleaned_iso = cleaned.replace("Z", "+00:00")
        dt = datetime.fromisoformat(cleaned_iso)
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except ValueError as exc:
        raise ValueError(f"Invalid {field_name} format. Expected YYYY-MM-DD or ISO datetime.") from exc


def calculate_age(dob_str: str):
    """Calculate age in years from a YYYY-MM-DD date of birth string."""
    if not dob_str:
        return None
    try:
        dob = parse_iso_date(dob_str, "date_of_birth").date()
        today = datetime.now(timezone.utc).date()
        years = today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))
        return max(0, years)
    except ValueError:
        return None


def serialize_value(val):
    """Recursively convert BSON/datetime values into JSON-serializable primitives."""
    if isinstance(val, ObjectId):
        return str(val)
    if isinstance(val, datetime):
        if val.tzinfo is None:
            val = val.replace(tzinfo=timezone.utc)
        return val.isoformat(timespec="milliseconds")
    if isinstance(val, date):
        return val.isoformat()
    if isinstance(val, list):
        return [serialize_value(item) for item in val]
    if isinstance(val, dict):
        return {k: serialize_value(v) for k, v in val.items()}
    return val


def serialize_doc(doc):
    """Serialize a MongoDB document, mapping _id to id and preserving stringified ObjectIds."""
    if doc is None:
        return None
    serialized = serialize_value(dict(doc))
    if "_id" in serialized:
        serialized["id"] = serialized.pop("_id")
    return serialized

