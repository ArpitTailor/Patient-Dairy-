import math


def parse_pagination(args, default_limit: int = 100, max_limit: int = 500) -> tuple[int, int, int]:
    """
    Parse optional `page` and `limit` query parameters.
    Returns (page, limit, skip). Raises ValueError on invalid integers.
    """
    raw_page = args.get("page")
    raw_limit = args.get("limit")

    try:
        page = int(raw_page) if raw_page not in (None, "") else 1
    except (TypeError, ValueError) as exc:
        raise ValueError("page must be a valid integer.") from exc

    try:
        limit = int(raw_limit) if raw_limit not in (None, "") else default_limit
    except (TypeError, ValueError) as exc:
        raise ValueError("limit must be a valid integer.") from exc

    page = max(1, page)
    limit = max(1, min(limit, max_limit))
    skip = (page - 1) * limit
    return page, limit, skip


def build_pagination_meta(total: int, page: int, limit: int) -> dict:
    """Return consistent pagination metadata alongside list responses."""
    return {
        "page": page,
        "limit": limit,
        "total": total,
        "pages": max(1, math.ceil(total / limit)) if limit else 1,
    }
