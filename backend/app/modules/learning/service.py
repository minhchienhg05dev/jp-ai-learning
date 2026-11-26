"""Nghiệp vụ học theo lộ trình. Mọi truy vấn Supabase nằm ở đây, router chỉ gọi lại.

Quy tắc mở khoá (UC07):
  - Bài đầu tiên của lộ trình luôn mở.
  - Bài thứ k chỉ mở khi bài k-1 đã hoàn thành (lesson_progress.completed_at có giá trị,
    tức đã đạt ngưỡng pass_ratio của chặng ở bài kiểm tra cuối bài - phần này module quiz ghi).
"""
from datetime import datetime, timezone

from fastapi import HTTPException, status

from app.core.supabase import get_admin_client, parallel, run_async

DEFAULT_ROADMAP_CODE = "ROADMAP_N5"  # Đợt 1 chưa có AI xếp lộ trình (UC16) nên ai cũng bắt đầu từ N5

# part gửi lên -> cột trong bảng lesson_progress
PART_COLUMN = {"vocab": "vocab_done", "kanji": "kanji_done", "grammar": "grammar_done"}


def _not_found(msg: str) -> HTTPException:
    return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=msg)


# ---------------------------------------------------------------- lộ trình đang học
# Mỗi truy vấn Supabase là một lượt đi mạng, nên truy vấn nào không cần kết quả của truy vấn khác thì gửi cùng lúc
# (parallel). Dựng lộ trình chỉ còn 3 nhịp: [lộ trình đang học + lộ trình N5 + tiến độ] -> chặng -> bài.
def _load_roadmap(db, user_id: str) -> tuple[dict, list[dict], list[dict], list[dict]]:
    """Lấy lộ trình đang học (chưa có thì gán N5), các chặng, các bài đã xuất bản và tiến độ của người dùng."""
    active, default, progress = parallel(
        lambda: db.table("user_roadmaps")
        .select("roadmap_id")
        .eq("user_id", user_id)
        .eq("is_active", True)
        .limit(1)
        .execute()
        .data,
        lambda: db.table("roadmaps")
        .select("*")
        .eq("code", DEFAULT_ROADMAP_CODE)
        .eq("status", "published")
        .limit(1)
        .execute()
        .data,
        lambda: db.table("lesson_progress").select("*").eq("user_id", user_id).execute().data,
    )
    if active:
        roadmap_id = active[0]["roadmap_id"]
        if default and default[0]["id"] == roadmap_id:
            rows = default
        else:
            rows = db.table("roadmaps").select("*").eq("id", roadmap_id).limit(1).execute().data
    else:
        rows = default
        if rows:
            db.table("user_roadmaps").insert({"user_id": user_id, "roadmap_id": rows[0]["id"], "is_active": True}).execute()
    if not rows:
        raise _not_found("Chưa có lộ trình học nào được xuất bản")
    roadmap = rows[0]

    milestones = db.table("milestones").select("*").eq("roadmap_id", roadmap["id"]).order("order_no").execute().data
    ms_ids = [m["id"] for m in milestones]
    lessons = (
        db.table("lessons").select("*").in_("milestone_id", ms_ids).eq("status", "published").execute().data if ms_ids else []
    )
    return roadmap, milestones, lessons, progress


def build_roadmap(user_id: str) -> dict:
    """Dựng lộ trình: chặng -> bài, kèm tiến độ và trạng thái mở khoá của từng bài."""
    roadmap, milestones, lessons, progress = _load_roadmap(get_admin_client(), user_id)
    progress_by_lesson = {p["lesson_id"]: p for p in progress}

    lessons_by_ms: dict[str, list[dict]] = {}
    for lesson in lessons:
        lessons_by_ms.setdefault(lesson["milestone_id"], []).append(lesson)

    previous_completed = True  # bài đầu tiên luôn mở
    out_milestones = []
    for m in milestones:  # đã sắp theo order_no
        items = []
        for lesson in sorted(lessons_by_ms.get(m["id"], []), key=lambda x: x["order_no"]):
            p = progress_by_lesson.get(lesson["id"], {})
            completed = p.get("completed_at") is not None
            items.append(
                {
                    "id": lesson["id"],
                    "code": lesson["code"],
                    "order_no": lesson["order_no"],
                    "title": lesson["title"],
                    "description": lesson.get("description"),
                    "kind": lesson.get("kind") or "standard",
                    "is_unlocked": previous_completed,
                    "is_completed": completed,
                    "vocab_done": p.get("vocab_done", False),
                    "kanji_done": p.get("kanji_done", False),
                    "grammar_done": p.get("grammar_done", False),
                    "best_ratio": float(p["best_ratio"]) if p.get("best_ratio") is not None else None,
                }
            )
            previous_completed = completed  # bài sau chỉ mở khi bài này đã hoàn thành
        out_milestones.append(
            {
                "id": m["id"],
                "order_no": m["order_no"],
                "title": m["title"],
                "pass_ratio": float(m["pass_ratio"]),
                "lessons": items,
            }
        )
    return {
        "id": roadmap["id"],
        "code": roadmap["code"],
        "title": roadmap["title"],
        "level": roadmap["level"],
        "description": roadmap.get("description"),
        "milestones": out_milestones,
    }


def get_my_roadmap(user_id: str) -> dict:
    return build_roadmap(user_id)


# ---------------------------------------------------------------- kiểm tra quyền vào bài
def lesson_context(user_id: str, lesson_id: str) -> dict:
    """Bài trong lộ trình đang học, kèm tiến độ, chặng và bài kế tiếp. Bài còn khoá thì báo 403, không có thì 404.
    Dùng chung cho bài thường và bài chữ cái (module kana)."""
    _, milestones, lessons, progress = _load_roadmap(get_admin_client(), user_id)
    progress_by_lesson = {p["lesson_id"]: p for p in progress}
    ms_order = {m["id"]: i for i, m in enumerate(milestones)}
    ordered = sorted(lessons, key=lambda x: (ms_order.get(x["milestone_id"], 0), x["order_no"]))

    previous_completed = True
    for i, lesson in enumerate(ordered):
        p = progress_by_lesson.get(lesson["id"], {})
        if lesson["id"] == lesson_id:
            if not previous_completed:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Bạn cần hoàn thành bài trước để mở khoá bài này",
                )
            return {
                "lesson": lesson,
                "progress": p,
                "milestone": next((m for m in milestones if m["id"] == lesson["milestone_id"]), {}),
                "next": ordered[i + 1] if i + 1 < len(ordered) else None,
            }
        previous_completed = p.get("completed_at") is not None
    raise _not_found("Bài học không có trong lộ trình của bạn")


def _require_unlocked(user_id: str, lesson_id: str) -> dict:
    """Chặn ở backend: người dùng gõ thẳng URL của bài còn khoá vẫn bị từ chối.
    Trả về dòng lesson_progress của bài đó (rỗng nếu chưa học) để khỏi phải truy vấn lại."""
    return lesson_context(user_id, lesson_id)["progress"]


def _progress_out(lesson_id: str, p: dict) -> dict:
    return {
        "lesson_id": lesson_id,
        "vocab_done": p.get("vocab_done", False),
        "kanji_done": p.get("kanji_done", False),
        "grammar_done": p.get("grammar_done", False),
        "practice_done": p.get("practice_done", False),
        "best_ratio": float(p["best_ratio"]) if p.get("best_ratio") is not None else None,
        "is_completed": p.get("completed_at") is not None,
    }


def _progress_row(db, user_id: str, lesson_id: str) -> dict:
    rows = db.table("lesson_progress").select("*").eq("user_id", user_id).eq("lesson_id", lesson_id).limit(1).execute().data
    return _progress_out(lesson_id, rows[0] if rows else {})


# ---------------------------------------------------------------- chi tiết bài học
def get_lesson_detail(user_id: str, lesson_id: str) -> dict:
    db = get_admin_client()

    def children(table: str):
        return lambda: db.table(table).select("*").eq("lesson_id", lesson_id).order("order_no").execute().data

    # Nội dung bài tải nền cùng lúc với bước kiểm tra khoá; bài còn khoá thì bỏ kết quả, không trả về.
    pending = [
        run_async(lambda: db.table("lessons").select("*").eq("id", lesson_id).eq("status", "published").limit(1).execute().data),
        run_async(children("vocabulary")),
        run_async(children("kanji")),
        run_async(children("grammar_points")),
    ]
    progress = _require_unlocked(user_id, lesson_id)
    rows, vocabulary, kanji, grammar = [f.result() for f in pending]
    if not rows:
        raise _not_found("Không tìm thấy bài học")
    lesson = rows[0]

    return {
        "id": lesson["id"],
        "code": lesson["code"],
        "title": lesson["title"],
        "description": lesson.get("description"),
        "level": lesson["level"],
        "kind": lesson.get("kind") or "standard",
        "vocabulary": vocabulary,
        "kanji": kanji,
        "grammar": grammar,
        "progress": _progress_out(lesson_id, progress),
    }


# ---------------------------------------------------------------- đánh dấu tiến độ
def mark_progress(user_id: str, lesson_id: str, part: str) -> dict:
    current = _require_unlocked(user_id, lesson_id)
    db = get_admin_client()
    # upsert chỉ ghi các cột được gửi, nên các cột khác (best_ratio, completed_at...) không bị xoá
    db.table("lesson_progress").upsert(
        {
            "user_id": user_id,
            "lesson_id": lesson_id,
            PART_COLUMN[part]: True,
            "updated_at": datetime.now(timezone.utc).isoformat(),
        },
        on_conflict="user_id,lesson_id",
    ).execute()
    # các mục vừa học vào lịch ôn ngắt quãng (UC22)
    from app.modules.srs.service import enroll_lesson_part

    enroll_lesson_part(user_id, lesson_id, part)
    return _progress_out(lesson_id, {**current, PART_COLUMN[part]: True})
