from datetime import datetime, timedelta, timezone

# Fixed India Standard Time (UTC+05:30; India has no DST, avoids OS tzdata issues)
CLINIC_TZ = timezone(timedelta(hours=5, minutes=30), name="IST")


def clinic_now() -> datetime:
    """Return current datetime in clinic timezone (IST)."""
    return datetime.now(CLINIC_TZ)


def clinic_today_str() -> str:
    """Return today's YYYY-MM-DD date string in clinic timezone (IST)."""
    return clinic_now().date().isoformat()


def clinic_today_utc_bounds() -> tuple[datetime, datetime]:
    """Return (start_utc, end_utc) datetimes representing the clinic's current local day."""
    local_now = clinic_now()
    local_start = datetime(local_now.year, local_now.month, local_now.day, tzinfo=CLINIC_TZ)
    local_end = local_start + timedelta(days=1)
    return local_start.astimezone(timezone.utc), local_end.astimezone(timezone.utc)


def clinic_month_utc_bounds(year: int, month: int) -> tuple[datetime, datetime]:
    """Return (start_utc, end_utc) datetimes representing a calendar month in IST."""
    local_start = datetime(year, month, 1, tzinfo=CLINIC_TZ)
    if month == 12:
        local_end = datetime(year + 1, 1, 1, tzinfo=CLINIC_TZ)
    else:
        local_end = datetime(year, month + 1, 1, tzinfo=CLINIC_TZ)
    return local_start.astimezone(timezone.utc), local_end.astimezone(timezone.utc)
