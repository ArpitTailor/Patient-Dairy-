import logging
from pymongo import MongoClient, ASCENDING, DESCENDING
from pymongo.errors import PyMongoError

logger = logging.getLogger(__name__)

_client = None
_db = None
_indexes_ensured = False


def init_db(mongo_uri: str, db_name: str):
    """Initialize MongoDB client, database reference, and required indexes."""
    global _client, _db, _indexes_ensured

    kwargs = {
        "serverSelectionTimeoutMS": 5000,
    }
    if mongo_uri.startswith("mongodb+srv://") or "tls=true" in mongo_uri.lower():
        kwargs["tls"] = True

    _client = MongoClient(mongo_uri, **kwargs)
    _db = _client[db_name]
    _indexes_ensured = False

    # Verify connection & create indexes; defer gracefully if DB is unreachable at build time
    try:
        _client.admin.command("ping")
        ensure_indexes(_db)
        _indexes_ensured = True
    except PyMongoError as exc:
        logger.warning("Deferred MongoDB index initialization: %s", exc)

    return _db


def get_db():
    """Return active PyMongo database instance, ensuring indexes on first connection."""
    global _indexes_ensured
    if _db is None:
        raise RuntimeError("Database has not been initialized. Call init_db first.")
    if not _indexes_ensured:
        ensure_indexes(_db)
        _indexes_ensured = True
    return _db


def get_client():
    """Return active PyMongo client instance."""
    return _client


def ensure_indexes(db):
    """Create MongoDB indexes across all collections for performance and integrity."""
    try:
        # Doctors collection
        db.doctors.create_index([("email", ASCENDING)], unique=True, name="idx_doctor_email")

        # Patients collection: unique patient_id per doctor + searchable fields
        db.patients.create_index(
            [("doctor_id", ASCENDING), ("patient_id", ASCENDING)],
            unique=True,
            name="idx_doctor_patient_id",
        )
        db.patients.create_index([("patient_id", ASCENDING)], name="idx_patient_id")
        db.patients.create_index([("mobile_number", ASCENDING)], name="idx_patient_phone")
        db.patients.create_index([("doctor_id", ASCENDING)], name="idx_patient_doctor_id")
        db.patients.create_index(
            [("doctor_id", ASCENDING), ("is_deleted", ASCENDING), ("updated_at", DESCENDING)],
            name="idx_doctor_patient_active_updated",
        )
        db.patients.create_index(
            [("doctor_id", ASCENDING), ("full_name", ASCENDING)],
            name="idx_doctor_patient_name",
        )

        # Atomic sequence counters collection
        db.counters.create_index([("doctor_id", ASCENDING)], name="idx_counter_doctor_id")

        # Case-taking records collection
        db.case_takings.create_index([("doctor_id", ASCENDING)], name="idx_casetaking_doctor_id")
        db.case_takings.create_index([("patient_id", ASCENDING)], name="idx_casetaking_patient_id")
        db.case_takings.create_index(
            [("doctor_id", ASCENDING), ("patient_id", ASCENDING), ("created_at", DESCENDING)],
            name="idx_casetaking_patient_date",
        )

        # Visits collection (CRITICAL: chronological timeline & date indexes)
        db.visits.create_index([("doctor_id", ASCENDING)], name="idx_visit_doctor_id")
        db.visits.create_index([("patient_id", ASCENDING)], name="idx_visit_patient_id")
        db.visits.create_index([("visit_date", DESCENDING)], name="idx_visit_date")
        db.visits.create_index(
            [("doctor_id", ASCENDING), ("patient_id", ASCENDING), ("visit_date", DESCENDING)],
            name="idx_visit_doctor_patient_date",
        )

        # Prescriptions collection
        db.prescriptions.create_index([("doctor_id", ASCENDING)], name="idx_rx_doctor_id")
        db.prescriptions.create_index([("patient_id", ASCENDING)], name="idx_rx_patient_id")
        db.prescriptions.create_index([("visit_id", ASCENDING)], name="idx_rx_visit_id")
        db.prescriptions.create_index([("prescription_date", DESCENDING)], name="idx_rx_date")

        # Medicines catalogue collection
        db.medicines.create_index(
            [("doctor_id", ASCENDING), ("name", ASCENDING)],
            name="idx_medicine_doctor_name",
        )

        # Appointments collection
        db.appointments.create_index([("doctor_id", ASCENDING)], name="idx_appt_doctor_id")
        db.appointments.create_index([("patient_id", ASCENDING)], name="idx_appt_patient_id")
        db.appointments.create_index([("appointment_date", ASCENDING)], name="idx_appt_date")
        db.appointments.create_index(
            [("doctor_id", ASCENDING), ("appointment_date", ASCENDING), ("status", ASCENDING)],
            name="idx_appt_doctor_date_status",
        )

        # Audit logs collection
        db.audit_logs.create_index([("doctor_id", ASCENDING)], name="idx_audit_doctor_id")
        db.audit_logs.create_index([("created_at", DESCENDING)], name="idx_audit_created_at")
        db.audit_logs.create_index(
            [("doctor_id", ASCENDING), ("entity_type", ASCENDING), ("entity_id", ASCENDING)],
            name="idx_audit_entity",
        )

        # JWT Token Blocklist with TTL cleanup
        db.token_blocklist.create_index([("jti", ASCENDING)], unique=True, name="idx_jti")
        db.token_blocklist.create_index(
            [("expires_at", ASCENDING)],
            expireAfterSeconds=0,
            name="idx_token_ttl",
        )
    except PyMongoError as exc:
        raise RuntimeError(f"Failed to create MongoDB indexes: {exc}") from exc

