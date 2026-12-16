from datetime import datetime, timezone
from app.utils.validators import clean_str


def _clean_section(raw: dict, fields: list) -> dict:
    raw = raw if isinstance(raw, dict) else {}
    return {field: clean_str(raw.get(field, ""), 2000) for field in fields}


def build_case_taking_doc(doctor_id, patient_id, data: dict) -> dict:
    """
    Build a structured Homeopathic Case-Taking clinical record (Sections A-E).
    Strictly clinical documentation; does not generate diagnoses or medicine suggestions.
    """
    basic_complaints = _clean_section(
        data.get("basic_complaints"),
        ["main_complaint", "duration", "location", "sensation", "modalities", "associated_symptoms"],
    )
    if not basic_complaints["main_complaint"]:
        raise ValueError("Main complaint is required in Basic Complaints.")

    mental_emotional = _clean_section(
        data.get("mental_emotional"),
        ["mood", "stress", "sleep_patterns", "emotional_symptoms"],
    )

    physical_symptoms = _clean_section(
        data.get("physical_symptoms"),
        [
            "appetite",
            "thirst",
            "digestion",
            "perspiration",
            "sleep",
            "thermal_preferences",
            "food_preferences",
        ],
    )

    medical_history = _clean_section(
        data.get("medical_history"),
        [
            "previous_illnesses",
            "previous_treatments",
            "current_medications",
            "allergies",
            "family_medical_history",
        ],
    )

    doctor_observations = _clean_section(
        data.get("doctor_observations"),
        ["clinical_examination", "doctor_notes", "relevant_findings"],
    )

    now = datetime.now(timezone.utc)
    return {
        "doctor_id": doctor_id,
        "patient_id": patient_id,
        "record_title": clean_str(data.get("record_title", "Homeopathic Case Record"), 160),
        "basic_complaints": basic_complaints,
        "mental_emotional": mental_emotional,
        "physical_symptoms": physical_symptoms,
        "medical_history": medical_history,
        "doctor_observations": doctor_observations,
        "created_at": now,
        "updated_at": now,
    }

