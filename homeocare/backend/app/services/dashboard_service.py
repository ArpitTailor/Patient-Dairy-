from pymongo import DESCENDING
from app.utils import (
    serialize_doc,
    clinic_now,
    clinic_today_str,
    clinic_today_utc_bounds,
    clinic_month_utc_bounds,
)


def get_dashboard_metrics(db, doctor_id):
    """Compute real-time clinic dashboard KPIs (IST-aware) via efficient MongoDB aggregations."""
    local_now = clinic_now()
    today_str = clinic_today_str()
    today_start, today_end = clinic_today_utc_bounds()
    month_start, _ = clinic_month_utc_bounds(local_now.year, local_now.month)

    # Build 6-month window metadata in IST
    month_buckets = []
    for offset in range(5, -1, -1):
        year = local_now.year
        month = local_now.month - offset
        while month <= 0:
            month += 12
            year -= 1
        start_utc, _ = clinic_month_utc_bounds(year, month)
        key = f"{year:04d}-{month:02d}"
        month_buckets.append(
            {
                "key": key,
                "month": start_utc.astimezone(local_now.tzinfo).strftime("%b %Y"),
                "short_month": start_utc.astimezone(local_now.tzinfo).strftime("%b"),
            }
        )
    first_year, first_month = map(int, month_buckets[0]["key"].split("-"))
    window_start_utc, _ = clinic_month_utc_bounds(first_year, first_month)

    active_patient_match = {"doctor_id": doctor_id, "is_deleted": {"$ne": True}}
    active_visit_match = {"doctor_id": doctor_id, "is_deleted": {"$ne": True}}
    active_appt_match = {"doctor_id": doctor_id, "is_deleted": {"$ne": True}}

    # Summary KPIs using $facet (1 query per collection instead of many round-trips)
    patient_agg = list(
        db.patients.aggregate(
            [
                {"$match": active_patient_match},
                {
                    "$facet": {
                        "total": [{"$count": "count"}],
                        "new_this_month": [
                            {"$match": {"registration_date": {"$gte": month_start}}},
                            {"$count": "count"},
                        ],
                        "returning": [
                            {"$match": {"visit_count": {"$gt": 1}}},
                            {"$count": "count"},
                        ],
                        "monthly_registrations": [
                            {"$match": {"registration_date": {"$gte": window_start_utc}}},
                            {
                                "$group": {
                                    "_id": {
                                        "$dateToString": {
                                            "format": "%Y-%m",
                                            "date": "$registration_date",
                                            "timezone": "+05:30",
                                        }
                                    },
                                    "count": {"$sum": 1},
                                }
                            },
                        ],
                    }
                },
            ]
        )
    )
    p_facet = patient_agg[0] if patient_agg else {}
    total_patients = p_facet.get("total", [{}])[0].get("count", 0) if p_facet.get("total") else 0
    new_patients = (
        p_facet.get("new_this_month", [{}])[0].get("count", 0)
        if p_facet.get("new_this_month")
        else 0
    )
    returning_patients = (
        p_facet.get("returning", [{}])[0].get("count", 0)
        if p_facet.get("returning")
        else 0
    )
    reg_by_month = {item["_id"]: item["count"] for item in p_facet.get("monthly_registrations", [])}

    visit_agg = list(
        db.visits.aggregate(
            [
                {"$match": active_visit_match},
                {
                    "$facet": {
                        "today": [
                            {"$match": {"visit_date": {"$gte": today_start, "$lt": today_end}}},
                            {"$count": "count"},
                        ],
                        "monthly_visits": [
                            {"$match": {"visit_date": {"$gte": window_start_utc}}},
                            {
                                "$group": {
                                    "_id": {
                                        "$dateToString": {
                                            "format": "%Y-%m",
                                            "date": "$visit_date",
                                            "timezone": "+05:30",
                                        }
                                    },
                                    "consultations": {"$sum": 1},
                                    "returning_visits": {
                                        "$sum": {"$cond": [{"$gt": ["$visit_number", 1]}, 1, 0]}
                                    },
                                }
                            },
                        ],
                    }
                },
            ]
        )
    )
    v_facet = visit_agg[0] if visit_agg else {}
    todays_consultations = (
        v_facet.get("today", [{}])[0].get("count", 0) if v_facet.get("today") else 0
    )
    visits_by_month = {item["_id"]: item for item in v_facet.get("monthly_visits", [])}

    upcoming_appointments = db.appointments.count_documents(
        {
            **active_appt_match,
            "status": "scheduled",
            "appointment_date": {"$gte": today_str},
        }
    )
    todays_appointments_list = [
        serialize_doc(doc)
        for doc in db.appointments.find(
            {
                **active_appt_match,
                "appointment_date": today_str,
            }
        ).sort("appointment_time", 1)
    ]

    monthly_statistics = []
    for bucket in month_buckets:
        v_item = visits_by_month.get(bucket["key"], {})
        monthly_statistics.append(
            {
                "month": bucket["month"],
                "short_month": bucket["short_month"],
                "new_patients": reg_by_month.get(bucket["key"], 0),
                "consultations": v_item.get("consultations", 0),
                "returning_visits": v_item.get("returning_visits", 0),
            }
        )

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
        "timezone": "Asia/Kolkata",
    }
