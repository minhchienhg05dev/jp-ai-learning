"""Thiết kế lộ trình (UC27): tạo lộ trình, chặng; kéo thả bài vào chặng; xuất bản.

Quy tắc:
- BR07: ngưỡng qua chặng từ 60% đến 100%.
- BR08: mỗi chặng tối đa 5 bài.
- Bài phải cùng cấp JLPT với lộ trình; một bài chỉ thuộc một chặng.
- Xoá chặng chỉ khi chặng trống. Xuất bản cần ít nhất một chặng có bài đã xuất bản.
- Biên tập viên soạn; kiểm duyệt viên xuất bản (như vòng đời nội dung).
"""
import re
from datetime import datetime, timezone

from fastapi import HTTPException, status

from app.core.security import CurrentUser
from app.core.supabase import get_admin_client, parallel

MAX_LESSONS_PER_MILESTONE = 5  # BR08


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _bad(msg: str) -> HTTPException:
    return HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, msg)


def _one(db, table: str, row_id: str, label: str) -> dict:
    try:
        rows = db.table(table).select("*").eq("id", row_id).limit(1).execute().data
    except Exception:
        rows = []
    if not rows:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Không tìm thấy {label}")
    return rows[0]


def _audit(db, user: CurrentUser, target: str, what: str, detail: dict | None = None) -> None:
    try:
        db.table("admin_audit").insert({"actor_id": user.id, "target_id": target, "action": "roadmap", "detail": {"what": what, **(detail or {})}}).execute()
    except Exception:
        pass


def _lesson_out(lsn: dict) -> dict:
    return {k: lsn.get(k) for k in ("id", "code", "title", "status", "order_no", "level", "is_sample")}


def list_roadmaps() -> dict:
    db = get_admin_client()
    roadmaps, milestones, lessons = parallel(
        lambda: db.table("roadmaps").select("*").execute().data,
        lambda: db.table("milestones").select("*").execute().data,
        lambda: db.table("lessons").select("id, code, title, status, order_no, level, milestone_id, is_sample").execute().data,
    )
    lessons = [lsn for lsn in lessons if lsn.get("status") not in ("archived", "rejected")]
    by_ms: dict[str, list[dict]] = {}
    for lsn in lessons:
        if lsn.get("milestone_id"):
            by_ms.setdefault(lsn["milestone_id"], []).append(lsn)
    out = []
    for r in sorted(roadmaps, key=lambda r: ("N5N4N3N2N1".find(r["level"]), r["code"])):
        ms = sorted((m for m in milestones if m["roadmap_id"] == r["id"]), key=lambda m: m["order_no"])
        out.append(
            {
                **{k: r.get(k) for k in ("id", "code", "title", "level", "description", "estimated_weeks", "status", "version")},
                "milestones": [
                    {
                        "id": m["id"],
                        "order_no": m["order_no"],
                        "title": m["title"],
                        "description": m.get("description"),
                        "pass_ratio": float(m.get("pass_ratio") or 0.8),
                        "lessons": [_lesson_out(x) for x in sorted(by_ms.get(m["id"], []), key=lambda x: (x.get("order_no") or 0, x["code"]))],
                    }
                    for m in ms
                ],
            }
        )
    known = {m["id"] for m in milestones}
    free = [_lesson_out(x) for x in sorted(lessons, key=lambda x: x["code"]) if not x.get("milestone_id") or x["milestone_id"] not in known]
    return {"roadmaps": out, "unassigned": free, "max_lessons": MAX_LESSONS_PER_MILESTONE}


def create_roadmap(user: CurrentUser, data: dict) -> dict:
    db = get_admin_client()
    code = data["code"].strip().upper()
    if not re.fullmatch(r"[A-Z0-9_]{3,40}", code):
        raise _bad("Mã lộ trình chỉ gồm chữ in hoa, số, dấu gạch dưới (3 - 40 ký tự), ví dụ ROADMAP_N5_CAP_TOC")
    if db.table("roadmaps").select("id").eq("code", code).execute().data:
        raise HTTPException(status.HTTP_409_CONFLICT, "Mã lộ trình đã tồn tại")
    row = db.table("roadmaps").insert({**data, "code": code, "status": "draft", "created_by": user.id}).execute().data[0]
    _audit(db, user, row["id"], "create", {"code": code})
    return row


def update_roadmap(user: CurrentUser, roadmap_id: str, data: dict) -> dict:
    db = get_admin_client()
    _one(db, "roadmaps", roadmap_id, "lộ trình")
    db.table("roadmaps").update({**data, "updated_at": _now()}).eq("id", roadmap_id).execute()
    _audit(db, user, roadmap_id, "update", {"fields": sorted(data)})
    return _one(db, "roadmaps", roadmap_id, "lộ trình")


def _check_ratio(ratio: float) -> None:
    if not 0.6 <= ratio <= 1:
        raise _bad("Ngưỡng qua chặng phải từ 60% đến 100% (BR07)")


def _write_milestone(db, row_id: str | None, data: dict) -> dict:
    """Ghi chặng; nếu chưa chạy migration 002 (chưa có cột description) thì bỏ mô tả."""
    def go(payload):
        if row_id:
            db.table("milestones").update(payload).eq("id", row_id).execute()
            return _one(db, "milestones", row_id, "chặng")
        return db.table("milestones").insert(payload).execute().data[0]

    try:
        return go(data)
    except Exception:
        if "description" not in data:
            raise
        return go({k: v for k, v in data.items() if k != "description"})


def add_milestone(user: CurrentUser, roadmap_id: str, data: dict) -> dict:
    db = get_admin_client()
    _one(db, "roadmaps", roadmap_id, "lộ trình")
    _check_ratio(data["pass_ratio"])
    rows = db.table("milestones").select("order_no").eq("roadmap_id", roadmap_id).execute().data
    order = max((r["order_no"] for r in rows), default=0) + 1
    row = _write_milestone(db, None, {**data, "roadmap_id": roadmap_id, "order_no": order})
    _audit(db, user, roadmap_id, "add_milestone", {"title": data["title"]})
    return row


def update_milestone(user: CurrentUser, milestone_id: str, data: dict) -> dict:
    db = get_admin_client()
    ms = _one(db, "milestones", milestone_id, "chặng")
    if "pass_ratio" in data:
        _check_ratio(data["pass_ratio"])
    row = _write_milestone(db, milestone_id, data)
    _audit(db, user, ms["roadmap_id"], "update_milestone", {"milestone": milestone_id})
    return row


def delete_milestone(user: CurrentUser, milestone_id: str) -> dict:
    db = get_admin_client()
    ms = _one(db, "milestones", milestone_id, "chặng")
    if db.table("lessons").select("id").eq("milestone_id", milestone_id).execute().data:
        raise HTTPException(status.HTTP_409_CONFLICT, "Chặng còn bài học. Kéo hết bài ra khỏi chặng rồi mới xoá được")
    db.table("milestones").delete().eq("id", milestone_id).execute()
    _renumber(db, ms["roadmap_id"], [m["id"] for m in sorted(db.table("milestones").select("*").eq("roadmap_id", ms["roadmap_id"]).execute().data, key=lambda m: m["order_no"])])
    _audit(db, user, ms["roadmap_id"], "delete_milestone", {"title": ms["title"]})
    return {"ok": True}


def _renumber(db, roadmap_id: str, ids: list[str]) -> None:
    # hai bước để không vướng ràng buộc unique (roadmap_id, order_no)
    for i, mid in enumerate(ids):
        db.table("milestones").update({"order_no": 1000 + i}).eq("id", mid).execute()
    for i, mid in enumerate(ids):
        db.table("milestones").update({"order_no": i + 1}).eq("id", mid).execute()


def save_layout(user: CurrentUser, roadmap_id: str, layout: list[dict]) -> dict:
    """Lưu thứ tự chặng và bài trong từng chặng. Bài từng thuộc lộ trình mà không có trong layout thì thành bài chưa xếp."""
    db = get_admin_client()
    roadmap = _one(db, "roadmaps", roadmap_id, "lộ trình")
    ms_rows = db.table("milestones").select("*").eq("roadmap_id", roadmap_id).execute().data
    ms_ids = {m["id"] for m in ms_rows}
    given = [m["id"] for m in layout]
    if set(given) != ms_ids or len(given) != len(ms_ids):
        raise _bad("Danh sách chặng không khớp với lộ trình. Tải lại trang rồi thử lại")
    lesson_ids = [lid for m in layout for lid in m["lesson_ids"]]
    if len(lesson_ids) != len(set(lesson_ids)):
        raise _bad("Một bài chỉ được nằm trong một chặng")
    for m in layout:
        if len(m["lesson_ids"]) > MAX_LESSONS_PER_MILESTONE:
            title = next(x["title"] for x in ms_rows if x["id"] == m["id"])
            raise _bad(f"Chặng \"{title}\" có {len(m['lesson_ids'])} bài, tối đa {MAX_LESSONS_PER_MILESTONE} bài mỗi chặng (BR08)")
    lessons = {x["id"]: x for x in (db.table("lessons").select("id, level, title, milestone_id").in_("id", lesson_ids).execute().data if lesson_ids else [])}
    missing = [lid for lid in lesson_ids if lid not in lessons]
    if missing:
        raise _bad("Có bài học không tồn tại")
    wrong = [x["title"] for x in lessons.values() if x["level"] != roadmap["level"]]
    if wrong:
        raise _bad(f"Bài \"{wrong[0]}\" không cùng cấp {roadmap['level']} với lộ trình")

    old = db.table("lessons").select("id").in_("milestone_id", list(ms_ids)).execute().data if ms_ids else []
    for x in old:
        if x["id"] not in lessons:
            db.table("lessons").update({"milestone_id": None}).eq("id", x["id"]).execute()
    _renumber(db, roadmap_id, given)
    for m in layout:
        for i, lid in enumerate(m["lesson_ids"]):
            db.table("lessons").update({"milestone_id": m["id"], "order_no": i + 1}).eq("id", lid).execute()
    db.table("roadmaps").update({"updated_at": _now()}).eq("id", roadmap_id).execute()
    _audit(db, user, roadmap_id, "layout", {"milestones": len(layout), "lessons": len(lesson_ids)})
    return list_roadmaps()


def publish_roadmap(user: CurrentUser, roadmap_id: str) -> dict:
    db = get_admin_client()
    r = _one(db, "roadmaps", roadmap_id, "lộ trình")
    ms_ids = [m["id"] for m in db.table("milestones").select("id").eq("roadmap_id", roadmap_id).execute().data]
    live = db.table("lessons").select("id").in_("milestone_id", ms_ids).eq("status", "published").execute().data if ms_ids else []
    if not live:
        raise HTTPException(status.HTTP_409_CONFLICT, "Lộ trình cần ít nhất một chặng có bài đã xuất bản")
    if r["status"] != "published":
        db.table("roadmaps").update({"status": "published", "version": (r.get("version") or 1) + (1 if r["status"] == "hidden" else 0), "updated_at": _now()}).eq("id", roadmap_id).execute()
    _audit(db, user, roadmap_id, "publish")
    return _one(db, "roadmaps", roadmap_id, "lộ trình")
