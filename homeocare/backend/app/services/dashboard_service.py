from datetime import datetime, timedelta, timezone
from pymongo import DESCENDING
from app.utils.validators import serialize_doc


def get_dashboard_metrics(db, doctor_id):
    """Compute real-time clinic dashboard KPIs, monthly stats, and recent activities."""
    now = datetime.now(timezone.utc)
    today_str = now.date().isoformat()
    today_start = datetime(now.year, now.month, now.day, tzinfo=timezone.utc)
    today_end = today_start + timedelta(days=1)
    month_start = datetime(now.year, now.month, 1, tzinfo=timezone.utc)

    total_patients = db.patients.count_documents({"doctor_id": doctor_id})
    new_patients = db.patients.count_documents(
        {"doctor_id": doctor_id, "registration_date": {"$gte": month_start}}
    )
    returning_patients = db.patients.count_documents(
        {"doctor_id": doctor_id, "visit_count": {"$gt": 1}}
    )
    todays_consultations = db.visits.count_documents(
        {
            "doctor_id": doctor_id,
            "visit_date": {"$gte": today_start, "$lt": today_end},
        }
    )
    upcoming_appointments = db.appointments.count_documents(
        {
            "doctor_id": doctor_id,
            "status": "scheduled",
            "appointment_date": {"$gte": today_str},
        }
    )
    todays_appointments_list = [
        serialize_doc(doc)
        for doc in db.appointments.find(
            {
                "doctor_id": doctor_id,
                "appointment_date": today_str,
            }
        ).sort("appointment_time", 1)
    ]

    # Monthly statistics over last 6 months (including current month)
    monthly_statistics = []
    for offset in range(5, -1, -1):
        year = now.year
        month = now.month - offset
        while month <= 0:
            month += 12
            year -= 1
        start = datetime(year, month, 1, tzinfo=timezone.utc)
        if month == 12:
            end = datetime(year + 1, 1, 1, tzinfo=timezone.utc)
        else:
            end = datetime(year, month + 1, 1, tzinfo=timezone.utc)

        reg_count = db.patients.count_documents(
            {"doctor_id": doctor_id, "registration_date": {"$gte": start, "$lt": end}}
        )
        consult_count = db.visits.count_documents(
            {"doctor_id": doctor_id, "visit_date": {"$gte": start, "$lt": end}}
        )
        returning_visits = db.visits.count_documents(
            {
                "doctor_id": doctor_id,
                "visit_date": {"$gte": start, "$lt": end},
                "visit_number": {"$gt": 1},
            }
        )
        monthly_statistics.append(
            {
                "month": start.strftime("%b %Y"),
                "short_month": start.strftime("%b"),
                "new_patients": reg_count,
                "consultations": consult_count,
                "returning_visits": returning_visits,
            }
        )

    # Recent activities from audit logs
    recent_activities = [
        serialize_doc(doc)
        for doc in db.audit_logs.find({"doctor_id": doctor_id})
        .sort("created_at", DESCENDING)
        .limit(12)
    ]

    return {
        "summary": {
            "total_patients": total_patients,
            "new_patients": new_patients,
            "returning_patients": returning_patients,
            "todays_consultations": todays_consultations,
            "upcoming_appointments": upcoming_appointments,
        },
        "monthly_statistics": monthly_statistics,
        "todays_appointments": todays_appointments_list,
        "recent_activities": recent_activities,
    }

