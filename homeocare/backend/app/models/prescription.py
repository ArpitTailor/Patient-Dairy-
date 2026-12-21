from datetime import datetime, timezone
from app.utils.validators import clean_str, parse_iso_date, parse_object_id


DEFAULT_HOMEOPATHIC_MEDICINES = [
    {"name": "Arnica Montana", "medicine_type": "Dilution", "default_potency": "30C", "category": "Trauma & Musculoskeletal"},
    {"name": "Nux Vomica", "medicine_type": "Dilution", "default_potency": "200C", "category": "Gastrointestinal & Stress"},
    {"name": "Arsenicum Album", "medicine_type": "Dilution", "default_potency": "30C", "category": "Respiratory & Anxiety"},
    {"name": "Pulsatilla Nigricans", "medicine_type": "Dilution", "default_potency": "30C", "category": "Constitutional & Hormonal"},
    {"name": "Belladonna", "medicine_type": "Dilution", "default_potency": "30C", "category": "Acute Inflammatory"},
    {"name": "Sulphur", "medicine_type": "Dilution", "default_potency": "200C", "category": "Dermatological & Constitutional"},
    {"name": "Bryonia Alba", "medicine_type": "Dilution", "default_potency": "30C", "category": "Respiratory & Joint"},
    {"name": "Rhus Toxicodendron", "medicine_type": "Dilution", "default_potency": "200C", "category": "Musculoskeletal"},
    {"name": "Lycopodium Clavatum", "medicine_type": "Dilution", "default_potency": "200C", "category": "Digestive & Hepatic"},
    {"name": "Phosphorus", "medicine_type": "Dilution", "default_potency": "200C", "category": "Respiratory & Constitutional"},
    {"name": "Ignatia Amara", "medicine_type": "Dilution", "default_potency": "200C", "category": "Emotional & Grief"},
    {"name": "Sepia Officinalis", "medicine_type": "Dilution", "default_potency": "200C", "category": "Hormonal & Fatigue"},
    {"name": "Calcarea Carbonica", "medicine_type": "Dilution", "default_potency": "200C", "category": "Constitutional"},
    {"name": "Silicea", "medicine_type": "Trituration", "default_potency": "6X", "category": "Suppurative & Connective"},
    {"name": "Thuja Occidentalis", "medicine_type": "Dilution", "default_potency": "200C", "category": "Dermatological"},
    {"name": "Aconitum Napellus", "medicine_type": "Dilution", "default_potency": "30C", "category": "Acute Onset"},
    {"name": "Gelsemium Sempervirens", "medicine_type": "Dilution", "default_potency": "30C", "category": "Neurological & Fatigue"},
    {"name": "Chamomilla", "medicine_type": "Dilution", "default_potency": "30C", "category": "Pediatric & Sensitivity"},
    {"name": "Hepar Sulphuris", "medicine_type": "Dilution", "default_potency": "30C", "category": "ENT & Suppuration"},
    {"name": "Kali Bichromicum", "medicine_type": "Dilution", "default_potency": "30C", "category": "Sinus & Mucosal"},
    {"name": "Natrum Muriaticum", "medicine_type": "Dilution", "default_potency": "200C", "category": "Constitutional & Headache"},
    {"name": "Apis Mellifica", "medicine_type": "Dilution", "default_potency": "30C", "category": "Edema & Allergic"},
    {"name": "Cantharis", "medicine_type": "Dilution", "default_potency": "30C", "category": "Urinary & Burns"},
    {"name": "Allium Cepa", "medicine_type": "Dilution", "default_potency": "30C", "category": "Coryza & Allergies"},
    {"name": "Calendula Officinalis", "medicine_type": "Mother Tincture (Q)", "default_potency": "Q", "category": "Wound Care"},
    {"name": "Berberis Vulgaris", "medicine_type": "Mother Tincture (Q)", "default_potency": "Q", "category": "Renal & Hepatic"},
    {"name": "Passiflora Incarnata", "medicine_type": "Mother Tincture (Q)", "default_potency": "Q", "category": "Sleep Support"},
    {"name": "Ferrum Phosphoricum", "medicine_type": "Biochemic", "default_potency": "6X", "category": "Biochemic Tissue Salt"},
    {"name": "Kali Phosphoricum", "medicine_type": "Biochemic", "default_potency": "6X", "category": "Nerve Tissue Salt"},
    {"name": "Magnesia Phosphorica", "medicine_type": "Biochemic", "default_potency": "6X", "category": "Spasmodic Pain"},
]


def seed_doctor_medicines(db, doctor_id):
    """Populate starter homeopathic medicine catalogue once per doctor."""
    doctor = db.doctors.find_one({"_id": doctor_id}, {"medicines_seeded": 1})
    if doctor and doctor.get("medicines_seeded"):
        return

    if db.medicines.count_documents({"doctor_id": doctor_id}) == 0:
        now = datetime.now(timezone.utc)
        docs = [
            {
                "doctor_id": doctor_id,
                "name": item["name"],
                "medicine_type": item["medicine_type"],
                "default_potency": item["default_potency"],
                "category": item["category"],
                "notes": "",
                "created_at": now,
                "updated_at": now,
            }
            for item in DEFAULT_HOMEOPATHIC_MEDICINES
        ]
        if docs:
            db.medicines.insert_many(docs)

    db.doctors.update_one({"_id": doctor_id}, {"$set": {"medicines_seeded": True}})


def validate_medicine_items(items: list) -> list:
    """Validate and normalize one or more prescribed medicine entries."""
    if not isinstance(items, list) or len(items) == 0:
        raise ValueError("At least one medicine must be included in a prescription.")

    cleaned_items = []
    for idx, item in enumerate(items, start=1):
        if not isinstance(item, dict):
            raise ValueError(f"Medicine entry #{idx} is invalid.")
        name = clean_str(item.get("medicine_name", ""), 140)
        if not name:
            raise ValueError(f"Medicine name is required for item #{idx}.")
        cleaned_items.append(
            {
                "medicine_name": name,
                "medicine_type": clean_str(item.get("medicine_type", "Dilution"), 80),
                "potency": clean_str(item.get("potency", "30C"), 40),
                "dosage": clean_str(item.get("dosage", ""), 120),
                "frequency": clean_str(item.get("frequency", ""), 120),
                "duration": clean_str(item.get("duration", ""), 80),
                "administration_instructions": clean_str(
                    item.get("administration_instructions", ""), 300
                ),
            }
        )
    return cleaned_items


def build_prescription_doc(doctor_id, patient_doc: dict, data: dict) -> dict:
    """Validate and construct a prescription document."""
    medicines = validate_medicine_items(data.get("medicines"))
    now = datetime.now(timezone.utc)

    rx_date_raw = clean_str(data.get("prescription_date", ""), 40)
    prescription_date = (
        parse_iso_date(rx_date_raw, "prescription_date") if rx_date_raw else now
    )

    follow_up_raw = clean_str(data.get("follow_up_date", ""), 40)
    follow_up_date = (
        parse_iso_date(follow_up_raw, "follow_up_date").date().isoformat()
        if follow_up_raw
        else ""
    )

    visit_id = None
    if data.get("visit_id"):
        visit_id = parse_object_id(data.get("visit_id"), "visit_id")

    return {
        "doctor_id": doctor_id,
        "patient_id": patient_doc["_id"],
        "patient_code": patient_doc.get("patient_id", ""),
        "visit_id": visit_id,
        "complaints_summary": clean_str(data.get("complaints_summary", ""), 600),
        "medicines": medicines,
        "doctor_notes": clean_str(data.get("doctor_notes", ""), 1500),
        "prescription_date": prescription_date,
        "follow_up_date": follow_up_date,
        "created_at": now,
        "updated_at": now,
    }

