"""Quản lý người dùng (UC28) và báo cáo thống kê (UC31).

Quy tắc:
- Không tự khoá, tự đổi vai trò của chính mình.
- Khoá phải có lý do; khoá thì chặn đăng nhập (ban ở Supabase Auth) và chặn ngay token đang dùng (quên token đã nhớ).
- Chỉ Super Admin đổi vai trò, và khoá được tài khoản quản trị; không hạ vai trò Super Admin cuối cùng.
- Mọi thao tác ghi nhật ký admin_audit.
"""
import csv
import io
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta, timezone

from fastapi import HTTPException, status

from app.core.security import ADMIN_ROLES, CurrentUser, forget_user
from app.core.supabase import get_admin_client, parallel
from app.modules.progress.activity import VN_TZ, today_vn

ROLES = {
    "learner": "Học viên",
    "editor": "Biên tập viên",
    "moderator": "Kiểm duyệt viên",
    "sysadmin": "Quản trị hệ thống",
    "superadmin": "Super Admin",
}
BAN_FOREVER = "876000h"  # 100 năm


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _vn_day(ts: str | None) -> date | None:
    if not ts:
        return None
    try:
        return datetime.fromisoformat(str(ts).replace("Z", "+00:00")).astimezone(VN_TZ).date()
    except ValueError:
        return None


def _auth_users(db) -> dict[str, dict]:
    """Email và lần đăng nhập cuối lấy từ Supabase Auth (bảng profiles không lưu email)."""
    out: dict[str, dict] = {}
    try:
        page = 1
        while page <= 20:
            batch = db.auth.admin.list_users(page=page, per_page=1000) or []
            for u in batch:
                out[str(u.id)] = {
                    "email": getattr(u, "email", None),
                    "last_sign_in_at": str(getattr(u, "last_sign_in_at", "") or "") or None,
                }
            if len(batch) < 1000:
                break
            page += 1
    except Exception:  # thiếu quyền hoặc lỗi mạng: vẫn hiện danh sách, chỉ thiếu email
        pass
    return out


def _audit(db, actor: CurrentUser, target_id: str, action: str, detail: dict) -> None:
    try:
        db.table("admin_audit").insert({"actor_id": actor.id, "target_id": target_id, "action": action, "detail": detail}).execute()
    except Exception:  # chưa chạy migration 002: không chặn thao tác chính
        pass


def _status_of(p: dict) -> str:
    if p.get("is_locked"):
        return "locked"
    if p.get("delete_requested_at"):
        return "delete_requested"
    return "active"


def _row(p: dict, auth: dict) -> dict:
    a = auth.get(str(p["id"]), {})
    return {
        "id": p["id"],
        "display_name": p.get("display_name") or "(chưa đặt tên)",
        "email": a.get("email"),
        "role": p.get("role", "learner"),
        "role_name": ROLES.get(p.get("role", "learner"), p.get("role")),
        "status": _status_of(p),
        "locked_reason": p.get("locked_reason"),
        "jlpt_goal": p.get("jlpt_goal"),
        "streak": p.get("streak_count") or 0,
        "created_at": p.get("created_at"),
        "last_active": p.get("last_active_date") or a.get("last_sign_in_at"),
    }


# ================================================================ UC28 danh sách, chi tiết
def list_users(q: str | None, role: str | None, status_: str | None, page: int, size: int) -> dict:
    db = get_admin_client()
    profiles, auth = parallel(lambda: db.table("profiles").select("*").execute().data, lambda: _auth_users(db))
    rows = [_row(p, auth) for p in profiles]
    counts = {
        "all": len(rows),
        "active": sum(r["status"] == "active" for r in rows),
        "locked": sum(r["status"] == "locked" for r in rows),
        "delete_requested": sum(r["status"] == "delete_requested" for r in rows),
        "by_role": dict(Counter(r["role"] for r in rows)),
    }
    if q:
        k = q.strip().lower()
        rows = [r for r in rows if k in (r["display_name"] or "").lower() or k in (r["email"] or "").lower() or k == str(r["id"])]
    if role:
        rows = [r for r in rows if r["role"] == role]
    if status_:
        rows = [r for r in rows if r["status"] == status_]
    rows.sort(key=lambda r: str(r["created_at"] or ""), reverse=True)
    start = (page - 1) * size
    return {"items": rows[start : start + size], "total": len(rows), "page": page, "size": size, "counts": counts, "roles": ROLES}


def _get_profile(db, user_id: str) -> dict:
    try:
        rows = db.table("profiles").select("*").eq("id", user_id).limit(1).execute().data
    except Exception:  # mã không đúng dạng uuid
        rows = []
    if not rows:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Không tìm thấy người dùng")
    return rows[0]


def detail(user_id: str) -> dict:
    db = get_admin_client()
    since = (today_vn() - timedelta(days=29)).isoformat()
    p = _get_profile(db, user_id)

    def audit():
        try:
            return db.table("admin_audit").select("*").eq("target_id", user_id).order("created_at", desc=True).limit(20).execute().data
        except Exception:
            return []

    auth, progress, attempts, days, tickets, logs, hist = parallel(
        lambda: _auth_users(db),
        lambda: db.table("lesson_progress").select("lesson_id, completed_at, best_ratio").eq("user_id", user_id).execute().data,
        lambda: db.table("quiz_attempts").select("kind, correct_ratio, passed, finished_at").eq("user_id", user_id).execute().data,
        lambda: db.table("study_days").select("*").eq("user_id", user_id).gte("day", since).execute().data,
        lambda: db.table("feedback_tickets").select("id").eq("user_id", user_id).execute().data,
        lambda: db.table("ai_logs").select("feature").eq("user_id", user_id).execute().data,
        audit,
    )
    finished = [a for a in attempts if a.get("finished_at")]
    ratios = [float(a["correct_ratio"]) for a in finished if a.get("correct_ratio") is not None]
    actors = {h["actor_id"] for h in hist if h.get("actor_id")}
    names = {}
    if actors:
        names = {r["id"]: r.get("display_name") for r in db.table("profiles").select("id, display_name").in_("id", list(actors)).execute().data}
    return {
        **_row(p, auth),
        "stats": {
            "lessons_completed": sum(1 for x in progress if x.get("completed_at")),
            "attempts": len(finished),
            "avg_ratio": round(sum(ratios) / len(ratios), 3) if ratios else None,
            "mock_exams": sum(1 for a in finished if a["kind"] == "mock_exam"),
            "minutes_30d": sum(d.get("minutes") or 0 for d in days),
            "active_days_30d": len(days),
            "tickets": len(tickets),
            "ai_calls": len(logs),
            "longest_streak": p.get("longest_streak") or 0,
        },
        "activity": sorted(({"day": d["day"], "minutes": d.get("minutes") or 0, "lessons": d.get("lessons") or 0} for d in days), key=lambda d: d["day"]),
        "history": [
            {"action": h["action"], "detail": h.get("detail") or {}, "actor": names.get(h.get("actor_id"), "Hệ thống"), "created_at": h["created_at"]}
            for h in hist
        ],
    }


# ================================================================ UC28 khoá, mở khoá, đổi vai trò
def _guard_target(actor: CurrentUser, target: dict) -> None:
    if str(target["id"]) == str(actor.id):
        raise HTTPException(status.HTTP_409_CONFLICT, "Không thể tự thay đổi tài khoản của chính mình ở đây")
    if target.get("role") in ADMIN_ROLES and actor.role != "superadmin":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Chỉ Super Admin được thao tác với tài khoản quản trị")


def set_lock(actor: CurrentUser, user_id: str, locked: bool, reason: str | None) -> dict:
    db = get_admin_client()
    target = _get_profile(db, user_id)
    _guard_target(actor, target)
    reason = (reason or "").strip()
    if locked and len(reason) < 5:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Hãy ghi lý do khoá (ít nhất 5 ký tự)")
    if bool(target.get("is_locked")) == locked:
        raise HTTPException(status.HTTP_409_CONFLICT, "Tài khoản đã bị khoá" if locked else "Tài khoản đang hoạt động")
    patch = {"is_locked": locked, "updated_at": _now()}
    try:
        db.table("profiles").update({**patch, "locked_reason": reason if locked else None}).eq("id", user_id).execute()
    except Exception:  # chưa có cột locked_reason (chưa chạy migration 002)
        db.table("profiles").update(patch).eq("id", user_id).execute()
    try:
        db.auth.admin.update_user_by_id(user_id, {"ban_duration": BAN_FOREVER if locked else "none"})
    except Exception:
        pass  # vẫn chặn được nhờ kiểm tra is_locked ở mỗi yêu cầu
    forget_user(user_id)
    _audit(db, actor, user_id, "lock" if locked else "unlock", {"reason": reason} if reason else {})
    return detail(user_id)


def set_role(actor: CurrentUser, user_id: str, role: str) -> dict:
    if actor.role != "superadmin":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Chỉ Super Admin được đổi vai trò")
    if role not in ROLES:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Vai trò không hợp lệ")
    db = get_admin_client()
    target = _get_profile(db, user_id)
    _guard_target(actor, target)
    old = target.get("role", "learner")
    if old == role:
        return detail(user_id)
    if old == "superadmin":
        supers = db.table("profiles").select("id").eq("role", "superadmin").execute().data
        if len(supers) <= 1:
            raise HTTPException(status.HTTP_409_CONFLICT, "Phải còn ít nhất một Super Admin")
    db.table("profiles").update({"role": role, "updated_at": _now()}).eq("id", user_id).execute()
    forget_user(user_id)
    _audit(db, actor, user_id, "role", {"from": old, "to": role})
    return detail(user_id)


# ================================================================ UC31 thống kê
def stats(days: int) -> dict:
    db = get_admin_client()
    today = today_vn()
    first = today - timedelta(days=days - 1)
    since_utc = datetime.combine(first, datetime.min.time(), VN_TZ).astimezone(timezone.utc).isoformat()

    profiles, study, progress, attempts, logs, tickets, lessons, questions = parallel(
        lambda: db.table("profiles").select("id, role, created_at, is_locked").execute().data,
        lambda: db.table("study_days").select("*").gte("day", (first - timedelta(days=7)).isoformat()).execute().data,
        lambda: db.table("lesson_progress").select("lesson_id, completed_at").gte("completed_at", since_utc).execute().data,
        lambda: db.table("quiz_attempts").select("kind, lesson_id, passed, correct_ratio, finished_at, user_id").gte("started_at", since_utc).execute().data,
        lambda: db.table("ai_logs").select("feature, status, created_at").gte("created_at", since_utc).execute().data,
        lambda: db.table("feedback_tickets").select("status").execute().data,
        lambda: db.table("lessons").select("id, title, code, status").execute().data,
        lambda: db.table("questions").select("status").execute().data,
    )

    series = {(first + timedelta(days=i)).isoformat(): {"new_users": 0, "active": set(), "minutes": 0, "lessons": 0, "attempts": 0, "ai": 0}
              for i in range(days)}

    def bump(d: date | None, key: str, n=1):
        if d and d.isoformat() in series:
            series[d.isoformat()][key] += n

    learners = [p for p in profiles if p.get("role", "learner") == "learner"]
    signup = {p["id"]: _vn_day(p.get("created_at")) for p in profiles}
    for p in profiles:
        bump(signup[p["id"]], "new_users")
    active_by_user: dict[str, set[str]] = defaultdict(set)
    for s in study:
        active_by_user[s["user_id"]].add(str(s["day"]))
        if str(s["day"]) in series:
            series[str(s["day"])]["active"].add(s["user_id"])
            series[str(s["day"])]["minutes"] += s.get("minutes") or 0
    for x in progress:
        bump(_vn_day(x.get("completed_at")), "lessons")
    finished = [a for a in attempts if a.get("finished_at") and a.get("user_id")]
    for a in finished:
        bump(_vn_day(a["finished_at"]), "attempts")
    for lg in logs:
        bump(_vn_day(lg.get("created_at")), "ai")

    daily = [
        {"day": d, "new_users": v["new_users"], "active_users": len(v["active"]), "minutes": v["minutes"],
         "lessons_completed": v["lessons"], "quiz_attempts": v["attempts"], "ai_calls": v["ai"]}
        for d, v in series.items()
    ]
    last7 = {(today - timedelta(days=i)).isoformat() for i in range(7)}
    wau = {u for u, ds in active_by_user.items() if ds & last7}

    # giữ chân ngày 7: người đăng ký trong kỳ, đủ 7 ngày, có học vào ngày thứ 7 trở đi
    cohort = [u for u, d in signup.items() if d and first <= d <= today - timedelta(days=7)]
    retained = [u for u in cohort if any(day >= (signup[u] + timedelta(days=7)).isoformat() for day in active_by_user.get(u, ()))]

    # bài khó: nhiều lượt kiểm tra cuối bài nhất mà tỉ lệ đạt thấp
    by_lesson: dict[str, list[dict]] = defaultdict(list)
    for a in finished:
        if a["kind"] == "lesson" and a.get("lesson_id"):
            by_lesson[a["lesson_id"]].append(a)
    lesson_name = {lsn["id"]: f"{lsn.get('code', '')} · {lsn['title']}" for lsn in lessons}
    hard = sorted(
        ({"lesson": lesson_name.get(lid, "Bài đã xoá"), "attempts": len(xs), "pass_rate": round(sum(1 for x in xs if x.get("passed")) / len(xs), 3)}
         for lid, xs in by_lesson.items() if len(xs) >= 3),
        key=lambda x: (x["pass_rate"], -x["attempts"]),
    )[:5]

    kinds = Counter(a["kind"] for a in finished)
    ratios = [float(a["correct_ratio"]) for a in finished if a.get("correct_ratio") is not None]
    mock = [a for a in finished if a["kind"] == "mock_exam"]
    active_today = len(series[today.isoformat()]["active"])
    return {
        "days": days,
        "totals": {
            "users": len(profiles),
            "learners": len(learners),
            "new_users": sum(d["new_users"] for d in daily),
            "locked": sum(1 for p in profiles if p.get("is_locked")),
            "dau": active_today,
            "wau": len(wau),
            "lessons_completed": sum(d["lessons_completed"] for d in daily),
            "quiz_attempts": len(finished),
            "avg_ratio": round(sum(ratios) / len(ratios), 3) if ratios else None,
            "mock_exams": len(mock),
            "mock_pass_rate": round(sum(1 for a in mock if a.get("passed")) / len(mock), 3) if mock else None,
            "minutes": sum(d["minutes"] for d in daily),
            "ai_calls": len(logs),
            "retention_d7": round(len(retained) / len(cohort), 3) if cohort else None,
            "retention_cohort": len(cohort),
            "open_tickets": sum(1 for t in tickets if t.get("status") in ("new", "in_progress")),
            "published_lessons": sum(1 for lsn in lessons if lsn.get("status") == "published"),
            "published_questions": sum(1 for q in questions if q.get("status") == "published"),
        },
        "daily": daily,
        "attempts_by_kind": dict(kinds),
        "roles": dict(Counter(p.get("role", "learner") for p in profiles)),
        "hard_lessons": hard,
    }


def stats_csv(days: int) -> str:
    data = stats(days)
    buf = io.StringIO()
    buf.write("﻿")  # Excel đọc đúng tiếng Việt
    cols = ["day", "new_users", "active_users", "minutes", "lessons_completed", "quiz_attempts", "ai_calls"]
    w = csv.writer(buf)
    w.writerow(["Ngày", "Người dùng mới", "Học viên hoạt động", "Phút học", "Bài hoàn thành", "Lượt kiểm tra", "Lượt gọi AI"])
    for d in data["daily"]:
        w.writerow([d[c] for c in cols])
    return buf.getvalue()
