"""Ghi nhận hoạt động học theo ngày (giờ Việt Nam) và chuỗi ngày học (BR20).

BR20: chuỗi tăng 1 khi trong ngày hoàn thành ít nhất 1 bài học, hoặc 10 phút học, hoặc 1 phiên Smart Review;
bỏ một ngày thì về 0. Các module khác gọi record(...) khi có hoạt động.
"""
from datetime import date, datetime, timedelta, timezone

from app.core.supabase import get_admin_client

VN_TZ = timezone(timedelta(hours=7))
MINUTES_FOR_STREAK = 10


def today_vn() -> date:
    return datetime.now(VN_TZ).date()


def current_streak(profile: dict, today: date | None = None) -> int:
    """Chuỗi đang có hiệu lực: nếu ngày gần nhất được tính đã quá hôm qua thì chuỗi đã đứt."""
    today = today or today_vn()
    d = profile.get("streak_date")
    if not d:
        return 0
    d = date.fromisoformat(str(d)[:10])
    return int(profile.get("streak_count") or 0) if d >= today - timedelta(days=1) else 0


def _bump_streak(db, user_id: str, today: date) -> None:
    rows = db.table("profiles").select("streak_count, streak_date, longest_streak").eq("id", user_id).limit(1).execute().data
    p = rows[0] if rows else {}
    last = date.fromisoformat(str(p["streak_date"])[:10]) if p.get("streak_date") else None
    if last == today:
        return
    streak = int(p.get("streak_count") or 0) + 1 if last == today - timedelta(days=1) else 1
    db.table("profiles").update(
        {"streak_count": streak, "streak_date": today.isoformat(), "longest_streak": max(streak, int(p.get("longest_streak") or 0))}
    ).eq("id", user_id).execute()


def record(user_id: str, minutes: int = 0, reviews: int = 0, lessons: int = 0, session_done: bool = False) -> dict:
    """Cộng dồn hoạt động hôm nay; đủ điều kiện BR20 thì tăng chuỗi ngày."""
    db = get_admin_client()
    today = today_vn()
    rows = db.table("study_days").select("*").eq("user_id", user_id).eq("day", today.isoformat()).limit(1).execute().data
    cur = rows[0] if rows else {"minutes": 0, "reviews": 0, "lessons": 0}
    row = {
        "user_id": user_id,
        "day": today.isoformat(),
        "minutes": int(cur.get("minutes") or 0) + minutes,
        "reviews": int(cur.get("reviews") or 0) + reviews,
        "lessons": int(cur.get("lessons") or 0) + lessons,
    }
    db.table("study_days").upsert(row, on_conflict="user_id,day").execute()
    if session_done or row["lessons"] >= 1 or row["minutes"] >= MINUTES_FOR_STREAK:
        _bump_streak(db, user_id, today)
    return row
