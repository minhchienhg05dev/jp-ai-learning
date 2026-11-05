"""Lộ trình công khai và học thử bài mẫu (UC01). Khách chưa đăng nhập dùng được.

BR14: khách chỉ thấy nội dung Đã xuất bản. Không bao giờ trả câu hỏi hay đáp án ở đây.
"""
from fastapi import HTTPException, status

from app.core.supabase import get_admin_client, run_async

LEVEL_ORDER = {"N5": 0, "N4": 1, "N3": 2, "N2": 3, "N1": 4}


def _published_lessons(db, milestone_ids: list[str]) -> list[dict]:
    if not milestone_ids:
        return []
    return (
        db.table("lessons")
        .select("id,code,order_no,title,description,is_sample,milestone_id")
        .in_("milestone_id", milestone_ids)
        .eq("status", "published")
        .execute()
        .data
    )


def list_roadmaps() -> list[dict]:
    db = get_admin_client()
    roadmaps = db.table("roadmaps").select("*").eq("status", "published").execute().data
    if not roadmaps:
        return []
    milestones = db.table("milestones").select("id,roadmap_id").in_("roadmap_id", [r["id"] for r in roadmaps]).execute().data
    lessons = _published_lessons(db, [m["id"] for m in milestones])
    roadmap_of = {m["id"]: m["roadmap_id"] for m in milestones}
    counts: dict[str, int] = {}
    for lesson in lessons:
        rid = roadmap_of.get(lesson["milestone_id"])
        counts[rid] = counts.get(rid, 0) + 1
    out = [
        {
            "id": r["id"],
            "code": r["code"],
            "title": r["title"],
            "level": r["level"],
            "description": r.get("description"),
            "estimated_weeks": r.get("estimated_weeks"),
            "lesson_count": counts.get(r["id"], 0),
        }
        for r in roadmaps
    ]
    return sorted(out, key=lambda r: (LEVEL_ORDER.get(r["level"], 9), r["code"]))


def get_roadmap(code: str) -> dict:
    db = get_admin_client()
    rows = db.table("roadmaps").select("*").eq("code", code).eq("status", "published").limit(1).execute().data
    if not rows:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Không tìm thấy lộ trình")
    roadmap = rows[0]
    milestones = db.table("milestones").select("*").eq("roadmap_id", roadmap["id"]).order("order_no").execute().data
    lessons = _published_lessons(db, [m["id"] for m in milestones])
    by_ms: dict[str, list[dict]] = {}
    for lesson in lessons:
        by_ms.setdefault(lesson["milestone_id"], []).append(lesson)
    return {
        "id": roadmap["id"],
        "code": roadmap["code"],
        "title": roadmap["title"],
        "level": roadmap["level"],
        "description": roadmap.get("description"),
        "estimated_weeks": roadmap.get("estimated_weeks"),
        "milestones": [
            {
                "id": m["id"],
                "order_no": m["order_no"],
                "title": m["title"],
                "lessons": [
                    {
                        "id": l["id"],
                        "code": l["code"],
                        "order_no": l["order_no"],
                        "title": l["title"],
                        "description": l.get("description"),
                        "is_sample": bool(l.get("is_sample")),
                    }
                    for l in sorted(by_ms.get(m["id"], []), key=lambda x: x["order_no"])
                ],
            }
            for m in milestones
        ],
    }


def get_sample_lesson(lesson_id: str) -> dict:
    db = get_admin_client()

    def children(table: str):
        return lambda: db.table(table).select("*").eq("lesson_id", lesson_id).order("order_no").execute().data

    # nội dung tải nền cùng lúc; bài không phải bài mẫu thì bỏ kết quả, không trả về
    pending = [run_async(children(t)) for t in ("vocabulary", "kanji", "grammar_points")]
    rows = db.table("lessons").select("*").eq("id", lesson_id).eq("status", "published").limit(1).execute().data
    if not rows:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Không tìm thấy bài học")
    lesson = rows[0]
    if not lesson.get("is_sample"):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Đăng ký tài khoản miễn phí để học bài này")
    vocabulary, kanji, grammar = [f.result() for f in pending]

    return {
        "id": lesson["id"],
        "code": lesson["code"],
        "title": lesson["title"],
        "description": lesson.get("description"),
        "level": lesson["level"],
        "vocabulary": vocabulary,
        "kanji": kanji,
        "grammar": grammar,
    }
