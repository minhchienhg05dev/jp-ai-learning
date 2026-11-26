"""Hồ sơ, mục tiêu học, nhắc học, đổi mật khẩu, xuất và xóa dữ liệu cá nhân (UC06, FR-09, FR-10, BR21)."""
import csv
import re
import io
import zipfile
from datetime import date, datetime, timedelta, timezone

from fastapi import HTTPException, status
from supabase_auth.errors import AuthError

from app.core.security import CurrentUser, forget_user
from app.core.supabase import get_admin_client, get_auth_client, parallel
from app.modules.auth.service import password_problems
from app.modules.progress.activity import VN_TZ, today_vn

DELETE_WAIT_DAYS = 30  # BR21: xóa sau 30 ngày, trong thời gian đó có thể hủy
EDITABLE = ("display_name", "jlpt_goal", "exam_date", "daily_minutes", "reminder_time", "reminder_channel", "voice_consent")


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _row(db, user_id: str) -> dict:
    rows = db.table("profiles").select("*").eq("id", user_id).limit(1).execute().data
    if not rows:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Không tìm thấy hồ sơ")
    return rows[0]


def _out(p: dict, email: str | None) -> dict:
    requested = p.get("delete_requested_at")
    delete_on = None
    if requested:
        # Ngày theo giờ Việt Nam: yêu cầu lúc 0h - 7h sáng vẫn tính đúng ngày trên lịch của người dùng
        asked = datetime.fromisoformat(str(requested).replace("Z", "+00:00"))
        if asked.tzinfo is None:
            asked = asked.replace(tzinfo=timezone.utc)
        delete_on = (asked.astimezone(VN_TZ) + timedelta(days=DELETE_WAIT_DAYS)).date().isoformat()
    exam = p.get("exam_date")
    days_to_exam = (date.fromisoformat(str(exam)[:10]) - today_vn()).days if exam else None
    return {
        "id": p["id"],
        "email": email,
        "display_name": p.get("display_name"),
        "avatar_url": p.get("avatar_url"),
        "role": p.get("role", "learner"),
        "jlpt_goal": p.get("jlpt_goal"),
        "exam_date": str(exam)[:10] if exam else None,
        "days_to_exam": days_to_exam,
        "daily_minutes": p.get("daily_minutes") or 30,
        "reminder_time": str(p["reminder_time"])[:5] if p.get("reminder_time") else None,
        "reminder_channel": p.get("reminder_channel"),
        "voice_consent": bool(p.get("voice_consent")),
        "streak_count": p.get("streak_count") or 0,
        "created_at": p.get("created_at"),
        "delete_requested_at": requested,
        "delete_on": delete_on,
    }


def get(user: CurrentUser) -> dict:
    return _out(_row(get_admin_client(), user.id), user.email)


def update(user: CurrentUser, data: dict) -> dict:
    changes = {k: v for k, v in data.items() if k in EDITABLE}
    if "display_name" in changes:
        name = (changes["display_name"] or "").strip()
        if not name:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Tên hiển thị không được để trống")
        changes["display_name"] = name
    if changes.get("exam_date"):
        if date.fromisoformat(str(changes["exam_date"])) < today_vn():
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Ngày thi phải từ hôm nay trở đi")
        changes["exam_date"] = str(changes["exam_date"])
    if changes.get("reminder_time"):
        changes["reminder_time"] = str(changes["reminder_time"])[:5]
    if not changes:
        return get(user)
    changes["updated_at"] = _now()
    db = get_admin_client()
    db.table("profiles").update(changes).eq("id", user.id).execute()
    return _out(_row(db, user.id), user.email)


def change_password(user: CurrentUser, current: str, new: str) -> dict:
    if not user.email:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Tài khoản đăng nhập bằng Google, hãy đặt mật khẩu qua Quên mật khẩu")
    try:
        get_auth_client().auth.sign_in_with_password({"email": user.email, "password": current})
    except AuthError as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Mật khẩu hiện tại không đúng") from exc
    if current == new:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Mật khẩu mới phải khác mật khẩu hiện tại")
    problems = password_problems(new, user.email)
    if problems:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Mật khẩu mới cần " + ", ".join(problems))
    get_admin_client().auth.admin.update_user_by_id(user.id, {"password": new})
    forget_user(user.id)
    return {"message": "Đã đổi mật khẩu"}


# ---------------------------------------------------------------- quyền dữ liệu cá nhân (FR-10)
EXPORT_TABLES = ("lesson_progress", "quiz_attempts", "mistake_items", "srs_items", "feedback_tickets")


def _collect(user: CurrentUser) -> dict:
    db = get_admin_client()
    profile, *rest = parallel(
        lambda: _row(db, user.id),
        *[(lambda t=t: db.table(t).select("*").eq("user_id", user.id).execute().data) for t in EXPORT_TABLES],
    )
    data = {"profile": {**profile, "email": user.email}, **dict(zip(EXPORT_TABLES, rest))}
    attempt_ids = [a["id"] for a in data["quiz_attempts"]]
    data["attempt_answers"] = db.table("attempt_answers").select("*").in_("attempt_id", attempt_ids).execute().data if attempt_ids else []
    return data


def export_json(user: CurrentUser) -> dict:
    return {"exported_at": _now(), **_collect(user)}


def export_zip(user: CurrentUser) -> bytes:
    """Mỗi bảng một file CSV, gói trong một file zip."""
    data = _collect(user)
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for name, rows in data.items():
            rows = [rows] if isinstance(rows, dict) else rows
            out = io.StringIO()
            cols = sorted({k for r in rows for k in r}) or ["(trống)"]
            w = csv.DictWriter(out, fieldnames=cols)
            w.writeheader()
            for r in rows:
                w.writerow({k: r.get(k) for k in cols})
            z.writestr(f"{name}.csv", "﻿" + out.getvalue())  # BOM để Excel đọc đúng tiếng Việt
    return buf.getvalue()


def request_delete(user: CurrentUser) -> dict:
    db = get_admin_client()
    if not _row(db, user.id).get("delete_requested_at"):
        db.table("profiles").update({"delete_requested_at": _now()}).eq("id", user.id).execute()
    return get(user)


def cancel_delete(user: CurrentUser) -> dict:
    get_admin_client().table("profiles").update({"delete_requested_at": None}).eq("id", user.id).execute()
    return get(user)


# ---------------------------------------------------------------- hướng dẫn sử dụng đã xem
TOUR_ID = re.compile(r"[a-z0-9-]{2,30}")


def tours_seen(user_id: str) -> dict:
    from app.modules.ai import common

    rows = common.get_items(user_id, "ui", "tours")
    return {"seen": sorted((rows[0]["content"].get("seen") or {}).keys()) if rows else []}


def mark_tours(user_id: str, ids: list[str], reset: bool = False) -> dict:
    """Gộp thêm các hướng dẫn vừa xem; reset thì xoá hết để hướng dẫn hiện lại. id không hợp lệ thì bỏ qua."""
    from app.modules.ai import common

    rows = [] if reset else common.get_items(user_id, "ui", "tours")
    seen = dict(rows[0]["content"].get("seen") or {}) if rows else {}
    now = datetime.now(timezone.utc).isoformat()
    for i in ids:
        if TOUR_ID.fullmatch(i) and i not in seen:
            seen[i] = now
    try:
        common.save_item(user_id, "ui", "tours", {"seen": seen})
    except Exception:  # chưa chạy migration 003: vẫn còn bản lưu trên trình duyệt
        pass
    return {"seen": sorted(seen)}
