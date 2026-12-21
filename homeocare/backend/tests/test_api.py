import os
import sys
import pytest
from pymongo import MongoClient

# Ensure backend root is on path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app import create_app
from app.config import Config


class TestConfig(Config):
    TESTING = True
    MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017")
    MONGO_DB_NAME = "homeocare_test_suite"


@pytest.fixture(scope="module")
def client():
    mongo_client = MongoClient(TestConfig.MONGO_URI)
    mongo_client.drop_database(TestConfig.MONGO_DB_NAME)

    app = create_app(TestConfig)
    with app.test_client() as test_client:
        yield test_client

    mongo_client.drop_database(TestConfig.MONGO_DB_NAME)
    mongo_client.close()


def _auth_header(token):
    return {"Authorization": f"Bearer {token}"}


def test_full_homeocare_backend_workflow(client):
    # 1. Health check
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.get_json()["database"] == "mongodb"

    # 2. Register Doctor A & Doctor B
    res = client.post(
        "/api/auth/register",
        json={
            "full_name": "Ananya Sharma",
            "email": "ananya@homeocare.test",
            "password": "StrongPassword123!",
            "qualification": "BHMS, MD (Hom)",
            "registration_number": "CCH-45890",
            "clinic_name": "Arogya Homeo Clinic",
            "clinic_address": "MG Road, Pune",
            "phone": "+91 9876543210",
        },
    )
    assert res.status_code == 201
    data_a = res.get_json()
    token_a = data_a["access_token"]
    assert data_a["doctor"]["email"] == "ananya@homeocare.test"
    assert "password_hash" not in data_a["doctor"]

    res_b = client.post(
        "/api/auth/register",
        json={
            "full_name": "Vikram Rao",
            "email": "vikram@homeocare.test",
            "password": "StrongPassword456!",
        },
    )
    assert res_b.status_code == 201
    token_b = res_b.get_json()["access_token"]

    # 3. Profile update
    prof = client.put(
        "/api/auth/profile",
        headers=_auth_header(token_a),
        json={"consultation_fee": "INR 500"},
    )
    assert prof.status_code == 200
    assert prof.get_json()["doctor"]["consultation_fee"] == "INR 500"

    # 4. Create Patient & test search + immutable registration_date
    p_res = client.post(
        "/api/patients",
        headers=_auth_header(token_a),
        json={
            "full_name": "Rohan Kulkarni",
            "date_of_birth": "1992-05-14",
            "gender": "Male",
            "mobile_number": "+91 9822011223",
            "email": "rohan@example.com",
            "address": "Kothrud, Pune",
            "occupation": "Software Engineer",
        },
    )
    assert p_res.status_code == 201
    patient = p_res.get_json()["patient"]
    assert patient["patient_id"] == "PT-1001"
    assert patient["age"] is not None
    orig_reg_date = patient["registration_date"]

    # Doctor B isolation check
    iso = client.get(f"/api/patients/{patient['id']}", headers=_auth_header(token_b))
    assert iso.status_code == 404

    # Search by Name, Phone, Patient ID
    assert len(client.get("/api/patients?q=Rohan", headers=_auth_header(token_a)).get_json()["patients"]) == 1
    assert len(client.get("/api/patients?q=9822011223", headers=_auth_header(token_a)).get_json()["patients"]) == 1
    assert len(client.get("/api/patients?q=PT-1001", headers=_auth_header(token_a)).get_json()["patients"]) == 1

    # Update patient attempting to overwrite registration_date (must stay immutable)
    upd = client.put(
        f"/api/patients/{patient['id']}",
        headers=_auth_header(token_a),
        json={"address": "Baner, Pune", "registration_date": "2000-01-01"},
    )
    assert upd.status_code == 200
    assert upd.get_json()["patient"]["registration_date"] == orig_reg_date
    assert upd.get_json()["patient"]["address"] == "Baner, Pune"

    # 5. Case Taking (Sections A-E)
    ct_res = client.post(
        "/api/case-takings",
        headers=_auth_header(token_a),
        json={
            "patient_id": patient["id"],
            "basic_complaints": {
                "main_complaint": "Recurrent seasonal allergic rhinitis",
                "duration": "3 years",
                "location": "Nasal mucosa & frontal sinus",
                "sensation": "Burning watery discharge",
                "modalities": "Worse early morning & cold air; better warm room",
                "associated_symptoms": "Frequent sneezing bouts",
            },
            "mental_emotional": {
                "mood": "Restless when unwell",
                "stress": "Work deadlines",
                "sleep_patterns": "Light sleep",
                "emotional_symptoms": "Irritable in morning",
            },
            "physical_symptoms": {
                "appetite": "Moderate",
                "thirst": "Frequent small sips",
                "digestion": "Mild acidity",
                "perspiration": "Moderate on forehead",
                "sleep": "7 hours",
                "thermal_preferences": "Chilly",
                "food_preferences": "Warm drinks",
            },
            "medical_history": {
                "previous_illnesses": "Childhood tonsillitis",
                "previous_treatments": "Antihistamines",
                "current_medications": "None",
                "allergies": "Dust mites",
                "family_medical_history": "Asthma (paternal)",
            },
            "doctor_observations": {
                "clinical_examination": "Mild turbinate hypertrophy",
                "doctor_notes": "Baseline constitutional intake recorded.",
                "relevant_findings": "No fever",
            },
        },
    )
    assert ct_res.status_code == 201

    # 6. Visits Timeline & Returning Patient Workflow
    v1 = client.post(
        "/api/visits",
        headers=_auth_header(token_a),
        json={
            "patient_id": patient["id"],
            "chief_complaint": "Initial consultation for allergic rhinitis",
            "is_historical_correction": True,
            "visit_date": "2026-12-10",
            "correction_reason": "Backdating initial clinic register entry",
        },
    )
    assert v1.status_code == 201
    assert v1.get_json()["visit"]["visit_number"] == 1

    v2 = client.post(
        "/api/visits",
        headers=_auth_header(token_a),
        json={
            "patient_id": patient["id"],
            "chief_complaint": "Follow-up: sneezing reduced by 40%",
            "symptoms_update": "Morning nasal congestion milder",
        },
    )
    assert v2.status_code == 201
    v2_data = v2.get_json()
    assert v2_data["visit"]["visit_number"] == 2
    assert v2_data["patient"]["visit_count"] == 2
    assert v2_data["patient"]["previous_visit_date"].startswith("2026-12-10")

    # 7. Medicines catalogue & Prescription + PDF generation
    meds = client.get("/api/medicines?q=Arsenicum", headers=_auth_header(token_a))
    assert meds.status_code == 200
    assert len(meds.get_json()["medicines"]) >= 1

    rx_res = client.post(
        "/api/prescriptions",
        headers=_auth_header(token_a),
        json={
            "patient_id": patient["id"],
            "visit_id": v2_data["visit"]["id"],
            "complaints_summary": "Allergic rhinitis follow-up",
            "follow_up_date": "2026-12-28",
            "doctor_notes": "Avoid chilled drinks and dust exposure.",
            "medicines": [
                {
                    "medicine_name": "Arsenicum Album",
                    "medicine_type": "Dilution",
                    "potency": "30C",
                    "dosage": "4 globules",
                    "frequency": "BD",
                    "duration": "15 days",
                    "administration_instructions": "30 mins before meals",
                }
            ],
        },
    )
    assert rx_res.status_code == 201
    rx_id = rx_res.get_json()["prescription"]["id"]

    pdf_res = client.get(f"/api/prescriptions/{rx_id}/pdf", headers=_auth_header(token_a))
    assert pdf_res.status_code == 200
    assert pdf_res.data.startswith(b"%PDF")

    # 8. Appointments
    appt_res = client.post(
        "/api/appointments",
        headers=_auth_header(token_a),
        json={
            "patient_id": patient["id"],
            "appointment_date": "2026-12-28",
            "appointment_time": "11:30",
            "appointment_type": "Follow-up",
            "reason": "Scheduled review",
            "follow_up_reminder": True,
        },
    )
    assert appt_res.status_code == 201
    appt_id = appt_res.get_json()["appointment"]["id"]

    upd_appt = client.put(
        f"/api/appointments/{appt_id}",
        headers=_auth_header(token_a),
        json={"status": "completed"},
    )
    assert upd_appt.status_code == 200
    assert upd_appt.get_json()["appointment"]["status"] == "completed"

    # 9. Dashboard metrics & Audit logs
    dash = client.get("/api/dashboard/metrics", headers=_auth_header(token_a))
    assert dash.status_code == 200
    summary = dash.get_json()["summary"]
    assert summary["total_patients"] == 1
    assert summary["returning_patients"] == 1

    logs = client.get("/api/dashboard/audit-logs", headers=_auth_header(token_a))
    assert logs.status_code == 200
    actions = [item["action"] for item in logs.get_json()["audit_logs"]]
    assert "VISIT_CREATED_HISTORICAL_CORRECTION" in actions

    # 10. Security regressions: invalid params, pagination, soft-delete, token revocation on password change
    assert client.get("/api/appointments?month=[", headers=_auth_header(token_a)).status_code == 400
    assert client.get("/api/dashboard/audit-logs?limit=abc", headers=_auth_header(token_a)).status_code == 400
    assert "pagination" in client.get("/api/patients", headers=_auth_header(token_a)).get_json()

    # Password change revokes previous token & returns fresh token
    ch = client.put(
        "/api/auth/change-password",
        headers=_auth_header(token_a),
        json={"current_password": "StrongPassword123!", "new_password": "NewStrongPassword789!"},
    )
    assert ch.status_code == 200
    fresh_token_a = ch.get_json()["access_token"]
    assert client.get("/api/auth/profile", headers=_auth_header(token_a)).status_code == 401
    assert client.get("/api/auth/profile", headers=_auth_header(fresh_token_a)).status_code == 200

    # Soft-delete archives patient (API returns 404, record stays in DB for retention)
    del_res = client.delete(f"/api/patients/{patient['id']}", headers=_auth_header(fresh_token_a))
    assert del_res.status_code == 200
    assert client.get(f"/api/patients/{patient['id']}", headers=_auth_header(fresh_token_a)).status_code == 404
    assert client.get("/api/dashboard/metrics", headers=_auth_header(fresh_token_a)).get_json()["summary"]["total_patients"] == 0

    # Delete all medicines -> should NOT auto-reseed on next GET
    all_meds = client.get("/api/medicines?limit=500", headers=_auth_header(token_b)).get_json()["medicines"]
    for m in all_meds:
        client.delete(f"/api/medicines/{m['id']}", headers=_auth_header(token_b))
    after_del_meds = client.get("/api/medicines", headers=_auth_header(token_b)).get_json()["medicines"]
    assert len(after_del_meds) == 0

    # 11. Secure Logout & Token Revocation
    out = client.post("/api/auth/logout", headers=_auth_header(fresh_token_a))
    assert out.status_code == 200
    after_out = client.get("/api/auth/profile", headers=_auth_header(fresh_token_a))
    assert after_out.status_code == 401

