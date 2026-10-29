"""Nghiệp vụ học theo lộ trình (UC07 - UC10). Mọi truy vấn Supabase của module learning nằm ở đây.

Phụ trách: Chiến.

Quy tắc mở khoá (UC07): bài đầu tiên của lộ trình luôn mở; bài thứ k chỉ mở khi bài k-1 đã hoàn thành
(cột lesson_progress.completed_at có giá trị, do bài kiểm tra cuối bài đặt khi đạt ngưỡng pass_ratio của chặng).
Thứ tự bài = sắp theo số chặng (milestone.order_no) rồi theo số bài trong chặng (lesson.order_no).
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from fastapi import HTTPException, status

from app.core.security import CurrentUser

DEFAULT_ROADMAP_CODE = "ROADMAP_N5"  # Đợt 1 chưa có AI xếp lộ trình (UC16), mọi học viên mới học N5

PART_COLUMN = {"vocab": "vocab_done", "kanji": "kanji_done", "grammar": "grammar_done"}


def _rows(res: Any) -> list[dict]:
    return (res.data if res is not None else None) or []


# ---------------------------------------------------------------------------
# Hàm thuần (không đụng database) - dễ viết test
# ---------------------------------------------------------------------------
def order_lessons(milestones: list[dict], lessons: list[dict]) -> list[dict]:
    """Sắp tất cả bài của lộ trình theo (số chặng, số bài trong chặng)."""
    ms_order = {m["id"]: m["order_no"] for m in milestones}
    in_roadmap = [l for l in lessons if l.get("milestone_id") in ms_order]
    return sorted(in_roadmap, key=lambda l: (ms_order[l["milestone_id"]], l["order_no"]))


def compute_unlocks(ordered_lessons: list[dict], progress_by_lesson: dict[str, dict]) -> dict[str, bool]:
    """lesson_id -> đã mở khoá chưa."""
    unlocked: dict[str, bool] = {}
    for i, lesson in enumerate(ordered_lessons):
        if i == 0:
            unlocked[lesson["id"]] = True
        else:
            prev = ordered_lessons[i - 1]
            unlocked[lesson["id"]] = bool((progress_by_lesson.get(prev["id"]) or {}).get("completed_at"))
    return unlocked


def build_roadmap_view(
    roadmap: dict, milestones: list[dict], lessons: list[dict], progress_by_lesson: dict[str, dict]
) -> dict:
    ordered = order_lessons(milestones, lessons)
    unlocks = compute_unlocks(ordered, progress_by_lesson)

    def lesson_item(l: dict) -> dict:
        p = progress_by_lesson.get(l["id"]) or {}
        best = p.get("best_ratio")
        return {
            "id": l["id"],
            "code": l["code"],
            "order_no": l["order_no"],
            "title": l["title"],
            "description": l.get("description"),
            "is_sample": bool(l.get("is_sample")),
            "is_unlocked": unlocks[l["id"]],
            "is_completed": bool(p.get("completed_at")),
            "vocab_done": bool(p.get("vocab_done")),
            "kanji_done": bool(p.get("kanji_done")),
            "grammar_done": bool(p.get("grammar_done")),
            "practice_done": bool(p.get("practice_done")),
            "best_ratio": float(best) if best is not None else None,
        }

    ms_items = []
    for m in sorted(milestones, key=lambda m: m["order_no"]):
        ms_lessons = [lesson_item(l) for l in ordered if l["milestone_id"] == m["id"]]
        ms_items.append(
            {
                "id": m["id"],
                "order_no": m["order_no"],
                "title": m["title"],
                "pass_ratio": float(m["pass_ratio"]),
                "lessons": ms_lessons,
            }
        )

    completed = sum(1 for l in ordered if (progress_by_lesson.get(l["id"]) or {}).get("completed_at"))
    next_lesson = next(
        (l["id"] for l in ordered if unlocks[l["id"]] and not (progress_by_lesson.get(l["id"]) or {}).get("completed_at")),
        None,
    )
    return {
        "roadmap": {
            "id": roadmap["id"],
            "code": roadmap["code"],
            "title": roadmap["title"],
            "level": roadmap["level"],
            "description": roadmap.get("description"),
            "estimated_weeks": roadmap.get("estimated_weeks"),
        },
        "milestones": ms_items,
        "total_lessons": len(ordered),
        "completed_lessons": completed,
        "next_lesson_id": next_lesson,
    }


# ---------------------------------------------------------------------------
# Truy vấn Supabase
# ---------------------------------------------------------------------------
def ensure_active_roadmap(client, user_id: str) -> dict:
    """Lộ trình đang học của người dùng; chưa có thì gán lộ trình mặc định (N5)."""
    active = _rows(client.table("user_roadmaps").select("roadmap_id").eq("user_id", user_id).eq("is_active", True).limit(1).execute())
    if active:
        found = _rows(client.table("roadmaps").select("*").eq("id", active[0]["roadmap_id"]).limit(1).execute())
        if found:
            return found[0]

    default = _rows(
        client.table("roadmaps").select("*").eq("code", DEFAULT_ROADMAP_CODE).eq("status", "published").limit(1).execute()
    ) or _rows(client.table("roadmaps").select("*").eq("level", "N5").eq("status", "published").limit(1).execute())
    if not default:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Hệ thống chưa có lộ trình nào được xuất bản")
    roadmap = default[0]
    try:
        client.table("user_roadmaps").insert({"user_id": user_id, "roadmap_id": roadmap["id"], "is_active": True}).execute()
    except Exception:
        # hai request cùng lúc: bản ghi đã được tạo bởi request kia, bỏ qua
        pass
    return roadmap


def load_state(client, user_id: str) -> dict:
    """Gom lộ trình + bài + tiến độ của người dùng."""
    roadmap = ensure_active_roadmap(client, user_id)
    milestones = _rows(client.table("milestones").select("*").eq("roadmap_id", roadmap["id"]).order("order_no").execute())
    lessons: list[dict] = []
    if milestones:
        lessons = _rows(
            client.table("lessons")
            .select("*")
            .in_("milestone_id", [m["id"] for m in milestones])
            .eq("status", "published")
            .execute()
        )
    progress: dict[str, dict] = {}
    if lessons:
        rows = _rows(
            client.table("lesson_progress")
            .select("*")
            .eq("user_id", user_id)
            .in_("lesson_id", [l["id"] for l in lessons])
            .execute()
        )
        progress = {r["lesson_id"]: r for r in rows}
    return {"roadmap": roadmap, "milestones": milestones, "lessons": lessons, "progress": progress}


def get_my_roadmap(client, user: CurrentUser) -> dict:
    s = load_state(client, user.id)
    return build_roadmap_view(s["roadmap"], s["milestones"], s["lessons"], s["progress"])


def _get_published_lesson(client, lesson_id: str) -> dict:
    found = _rows(client.table("lessons").select("*").eq("id", lesson_id).eq("status", "published").limit(1).execute())
    if not found:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Không tìm thấy bài học")
    return found[0]


def check_lesson_access(client, user: CurrentUser, lesson: dict) -> dict:
    """Chặn ở backend: bài còn khoá thì 403 (người dùng gõ thẳng URL cũng không vào được).

    Trả về bản ghi lesson_progress của người dùng ở bài này (có thể rỗng).
    Admin được xem mọi bài đã xuất bản để kiểm tra nội dung. Bài học thử (is_sample) ai cũng xem được.
    """
    s = load_state(client, user.id)
    progress = s["progress"].get(lesson["id"]) or {}
    if user.is_admin:
        return progress
    ordered = order_lessons(s["milestones"], s["lessons"])
    unlocks = compute_unlocks(ordered, s["progress"])
    if lesson["id"] in unlocks:
        if not unlocks[lesson["id"]]:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Bạn cần hoàn thành bài trước để mở khoá bài này")
        return progress
    if lesson.get("is_sample"):
        return progress
    raise HTTPException(status.HTTP_403_FORBIDDEN, "Bài học này không thuộc lộ trình của bạn")


def _progress_view(p: dict) -> dict:
    best = p.get("best_ratio")
    return {
        "vocab_done": bool(p.get("vocab_done")),
        "kanji_done": bool(p.get("kanji_done")),
        "grammar_done": bool(p.get("grammar_done")),
        "practice_done": bool(p.get("practice_done")),
        "best_ratio": float(best) if best is not None else None,
        "completed": bool(p.get("completed_at")),
    }


def get_lesson_detail(client, user: CurrentUser, lesson_id: str) -> dict:
    lesson = _get_published_lesson(client, lesson_id)
    progress = check_lesson_access(client, user, lesson)

    def children(table: str) -> list[dict]:
        return _rows(client.table(table).select("*").eq("lesson_id", lesson["id"]).order("order_no").execute())

    return {
        "lesson": {
            "id": lesson["id"],
            "code": lesson["code"],
            "order_no": lesson["order_no"],
            "title": lesson["title"],
            "level": lesson["level"],
            "description": lesson.get("description"),
            "is_sample": bool(lesson.get("is_sample")),
        },
        "vocabulary": children("vocabulary"),
        "kanji": children("kanji"),
        "grammar": children("grammar_points"),
        "progress": _progress_view(progress),
    }


def mark_part_done(client, user: CurrentUser, lesson_id: str, part: str) -> dict:
    lesson = _get_published_lesson(client, lesson_id)
    check_lesson_access(client, user, lesson)
    row = {
        "user_id": user.id,
        "lesson_id": lesson["id"],
        PART_COLUMN[part]: True,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    # chỉ các cột có trong row bị ghi đè; các cờ khác (và completed_at) giữ nguyên
    res = client.table("lesson_progress").upsert(row, on_conflict="user_id,lesson_id").execute()
    saved = _rows(res)[0] if _rows(res) else row
    return _progress_view(saved)
