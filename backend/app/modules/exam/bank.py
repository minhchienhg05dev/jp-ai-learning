"""Ngân hàng câu hỏi đã xuất bản (BR14, BR24) kèm vị trí bài trong lộ trình. Dùng chung cho thi thử, test năng lực."""
from datetime import datetime, timezone

from app.core.supabase import parallel


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def parse_ts(ts) -> datetime | None:
    return datetime.fromisoformat(str(ts).replace("Z", "+00:00")) if ts else None


def lesson_order(db, level: str = "N5", include_kana: bool = False) -> list[dict]:
    """Các bài đã xuất bản của cấp độ, xếp theo chặng rồi theo thứ tự trong chặng. Mỗi bài có idx từ 1.
    Mặc định bỏ bài chữ cái (kind = 'kana', migration 005): các bài này không có câu hỏi trong ngân hàng đề,
    nên số bài trong test năng lực, thi thử vẫn đếm từ bài ngữ pháp đầu tiên."""
    roadmaps, milestones, lessons = parallel(
        lambda: db.table("roadmaps").select("id, level, status").eq("level", level).execute().data,
        lambda: db.table("milestones").select("id, roadmap_id, order_no").execute().data,
        # chọn "*" để vẫn chạy khi database chưa có cột kind (chưa chạy migration 005)
        lambda: db.table("lessons").select("*").eq("status", "published").execute().data,
    )
    rm_ids = {r["id"] for r in roadmaps}
    ms = {m["id"]: m for m in milestones if m["roadmap_id"] in rm_ids}
    rows = [
        l
        for l in lessons
        if l.get("milestone_id") in ms and (include_kana or (l.get("kind") or "standard") != "kana")
    ]
    rows.sort(key=lambda l: (ms[l["milestone_id"]]["order_no"], l["order_no"]))
    return [{**l, "idx": i} for i, l in enumerate(rows, 1)]


def bank(db, level: str = "N5") -> tuple[list[dict], list[dict]]:
    """(câu hỏi đã xuất bản thuộc các bài của cấp độ, danh sách bài theo thứ tự)."""
    order = lesson_order(db, level)
    idx = {l["id"]: l["idx"] for l in order}
    qs = db.table("questions").select("*").eq("status", "published").in_("lesson_id", list(idx)).execute().data if idx else []
    return [{**q, "lesson_idx": idx[q["lesson_id"]]} for q in qs], order


def public(q: dict) -> dict:
    """Câu hỏi gửi cho người làm bài: không có đáp án, không có giải thích."""
    return {
        "id": q["id"],
        "skill": q.get("skill"),
        "question_text": q["question_text"],
        "options": [{"key": o["key"], "text": o["text"]} for o in q["options"]],
    }


def reviewed(q: dict, chosen: str | None) -> dict:
    """Câu hỏi sau khi nộp: có đáp án, giải thích từng phương án."""
    return {
        **public(q),
        "chosen_key": chosen,
        "correct_key": q["correct_key"],
        "is_correct": chosen == q["correct_key"],
        "explanation": q.get("explanation"),
        "options": [{"key": o["key"], "text": o["text"], "explain": o.get("explain")} for o in q["options"]],
    }


def questions_by_id(db, ids: list[str]) -> dict[str, dict]:
    if not ids:
        return {}
    return {q["id"]: q for q in db.table("questions").select("*").in_("id", ids).execute().data}
