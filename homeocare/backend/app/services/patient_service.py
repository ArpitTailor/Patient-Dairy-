from datetime import datetime, timezone
from pymongo import DESCENDING, ASCENDING
from app.utils.validators import serialize_doc


def sync_patient_visit_dates(db, doctor_id, patient_id):
    """
    Recompute latest_visit_date, previous_visit_date, and visit_count from the
    visits collection without ever modifying registration_date.
    """
    visits = list(
        db.visits.find(
            {"doctor_id": doctor_id, "patient_id": patient_id, "is_deleted": {"$ne": True}},
            {"visit_date": 1},
        ).sort("visit_date", DESCENDING)
    )
    visit_count = len(visits)
    latest_visit_date = visits[0]["visit_date"] if visit_count >= 1 else None
    previous_visit_date = visits[1]["visit_date"] if visit_count >= 2 else None

    db.patients.update_one(
        {"_id": patient_id, "doctor_id": doctor_id, "is_deleted": {"$ne": True}},
        {
            "$set": {
                "visit_count": visit_count,
                "latest_visit_date": latest_visit_date,
                "previous_visit_date": previous_visit_date,
                "updated_at": datetime.now(timezone.utc),
            }
        },
    )


def get_full_patient_profile(db, doctor_id, patient_id):
    """Return complete patient profile including case history, visits, prescriptions, and appointments."""
    patient = db.patients.find_one(
        {"_id": patient_id, "doctor_id": doctor_id, "is_deleted": {"$ne": True}}
    )
    if not patient:
        return None

    case_takings = [
        serialize_doc(doc)
        for doc in db.case_takings.find(
            {"doctor_id": doctor_id, "patient_id": patient_id, "is_deleted": {"$ne": True}}
        ).sort("created_at", DESCENDING)
    ]

    visits = [
        serialize_doc(doc)
        for doc in db.visits.find(
            {"doctor_id": doctor_id, "patient_id": patient_id, "is_deleted": {"$ne": True}}
        ).sort("visit_date", ASCENDING)
    ]

    prescriptions = [
        serialize_doc(doc)
        for doc in db.prescriptions.find(
            {"doctor_id": doctor_id, "patient_id": patient_id, "is_deleted": {"$ne": True}}
        ).sort("prescription_date", DESCENDING)
    ]

    appointments = [
        serialize_doc(doc)
        for doc in db.appointments.find(
            {"doctor_id": doctor_id, "patient_id": patient_id, "is_deleted": {"$ne": True}}
        ).sort([("appointment_date", DESCENDING), ("appointment_time", DESCENDING)])
    ]

    return {
        "patient": serialize_doc(patient),
        "case_takings": case_takings,
        "visits": visits,
        "prescriptions": prescriptions,
        "appointments": appointments,
    }

