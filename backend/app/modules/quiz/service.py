"""Bài kiểm tra cuối bài, chấm điểm, mở khoá bài sau, sổ tay lỗi sai (UC12).

Luồng:
  1. start_lesson_quiz: tạo một lượt làm bài (quiz_attempts) và trả câu hỏi KHÔNG kèm đáp án.
  2. submit: chấm điểm ở server (không tin kết quả do trình duyệt gửi), lưu từng câu trả lời,
     cập nhật tiến độ bài; đạt ngưỡng pass_ratio của chặng thì ghi completed_at -> bài sau tự mở khoá
     (quy tắc mở khoá nằm ở app/modules/learning/service.py).
  3. Sổ tay lỗi sai (BR19): câu sai được thêm vào sổ; đúng 2 lần liên tiếp ở 2 lượt khác nhau thì gỡ.
"""
from datetime import datetime, timezone

from fastapi import HTTPException, status

from app.core.supabase import get_admin_client, parallel, run_async
from app.modules.learning import service as learning

RESOLVE_STREAK = 2  # BR19: đúng 2 lần liên tiếp ở 2 phiên khác nhau thì gỡ khỏi sổ tay


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _lesson_with_pass_ratio(db, lesson_id: str) -> tuple[dict, float]:
    rows = db.table("lessons").select("*").eq("id", lesson_id).limit(1).execute().data
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy bài học")
    lesson = rows[0]
    pass_ratio = 0.8
    if lesson.get("milestone_id"):
        ms = db.table("milestones").select("pass_ratio").eq("id", lesson["milestone_id"]).limit(1).execute().data
        if ms:
            pass_ratio = float(ms[0]["pass_ratio"])
    return lesson, pass_ratio


def _published_questions(db, lesson_id: str) -> list[dict]:
    return (
        db.table("questions")
        .select("*")
        .eq("lesson_id", lesson_id)
        .eq("status", "published")
        .order("code")
        .execute()
        .data
    )


# ---------------------------------------------------------------- 1. bắt đầu
def start_lesson_quiz(user_id: str, lesson_id: str) -> dict:
    db = get_admin_client()
    # tải bài và câu hỏi chạy nền trong lúc kiểm tra khoá
    lesson_job = run_async(lambda: _lesson_with_pass_ratio(db, lesson_id))
    questions_job = run_async(lambda: _published_questions(db, lesson_id))
    learning._require_unlocked(user_id, lesson_id)  # bài còn khoá thì không được làm kiểm tra
    lesson, pass_ratio = lesson_job.result()
    questions = questions_job.result()
    if not questions:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bài này chưa có câu hỏi kiểm tra")

    attempt = (
        db.table("quiz_attempts")
        .insert({"user_id": user_id, "kind": "lesson", "lesson_id": lesson_id, "total": len(questions)})
        .execute()
        .data[0]
    )
    return {
        "attempt_id": attempt["id"],
        "lesson_id": lesson_id,
        "lesson_title": lesson["title"],
        "pass_ratio": pass_ratio,
        "questions": [
            {
                "id": q["id"],
                "code": q["code"],
                "skill": q["skill"],
                "question_text": q["question_text"],
                "passage": q.get("passage"),
                "audio_url": q.get("audio_url"),
                # chỉ gửi key + text; đáp án đúng và giải thích chỉ trả về sau khi nộp
                "options": [{"key": o["key"], "text": o["text"]} for o in q["options"]],
            }
            for q in questions
        ],
    }


# ---------------------------------------------------------------- 2. nộp bài
def _mistake_write(db, user_id: str, attempt_id: str, question_id: str, is_correct: bool, item: dict | None):
    """Trả về hàm ghi sổ tay lỗi sai cho một câu (None nếu không cần ghi). item: dòng mistake_items hiện có."""
    if not is_correct:
        if item:
            return (
                db.table("mistake_items")
                .update(
                    {
                        "wrong_count": item["wrong_count"] + 1,
                        "correct_streak": 0,
                        "last_session_id": attempt_id,
                        "last_wrong_at": _now(),
                        "resolved_at": None,  # sai lại thì quay về sổ tay
                    }
                )
                .eq("user_id", user_id)
                .eq("question_id", question_id)
                .execute
            )
        return (
            db.table("mistake_items")
            .insert({"user_id": user_id, "question_id": question_id, "last_session_id": attempt_id})
            .execute
        )
    # Trả lời đúng: chỉ đáng kể khi câu đang nằm trong sổ tay và là lượt làm khác lượt trước
    if item and item.get("resolved_at") is None and item.get("last_session_id") != attempt_id:
        streak = item["correct_streak"] + 1
        return (
            db.table("mistake_items")
            .update(
                {
                    "correct_streak": streak,
                    "last_session_id": attempt_id,
                    "resolved_at": _now() if streak >= RESOLVE_STREAK else None,
                }
            )
            .eq("user_id", user_id)
            .eq("question_id", question_id)
            .execute
        )
    return None


def submit(user_id: str, attempt_id: str, answers: list[dict]) -> dict:
    # Các truy vấn độc lập được gửi cùng lúc: đọc 1 nhịp, đọc song song 1 nhịp, ghi song song 1 nhịp.
    db = get_admin_client()
    rows = db.table("quiz_attempts").select("*").eq("id", attempt_id).limit(1).execute().data
    if not rows or rows[0]["user_id"] != user_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy lượt làm bài")
    attempt = rows[0]
    if attempt.get("finished_at"):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Lượt làm bài này đã nộp rồi")

    lesson_id = attempt["lesson_id"]
    (_, pass_ratio), questions, mistake_rows, prog = parallel(
        lambda: _lesson_with_pass_ratio(db, lesson_id),
        lambda: _published_questions(db, lesson_id),
        lambda: db.table("mistake_items").select("*").eq("user_id", user_id).execute().data,
        lambda: db.table("lesson_progress")
        .select("*")
        .eq("user_id", user_id)
        .eq("lesson_id", lesson_id)
        .limit(1)
        .execute()
        .data,
    )
    mistakes = {m["question_id"]: m for m in mistake_rows}
    chosen = {a["question_id"]: a.get("chosen_key") for a in answers}

    details, answer_rows, writes = [], [], []
    for q in questions:
        key = chosen.get(q["id"])
        ok = key == q["correct_key"]
        answer_rows.append({"attempt_id": attempt_id, "question_id": q["id"], "chosen_key": key, "is_correct": ok})
        details.append(
            {
                "question_id": q["id"],
                "question_text": q["question_text"],
                "chosen_key": key,
                "correct_key": q["correct_key"],
                "is_correct": ok,
                "explanation": q["explanation"],
                "options": [{"key": o["key"], "text": o["text"], "explain": o.get("explain")} for o in q["options"]],
            }
        )
        write = _mistake_write(db, user_id, attempt_id, q["id"], ok, mistakes.get(q["id"]))
        if write:
            writes.append(write)

    total = len(questions)
    correct = sum(1 for d in details if d["is_correct"])
    ratio = round(correct / total, 3) if total else 0.0
    passed = ratio >= pass_ratio

    # Cập nhật tiến độ bài: giữ điểm cao nhất; lần đầu đạt ngưỡng thì ghi completed_at để mở bài sau
    old = prog[0] if prog else {}
    best = max(float(old["best_ratio"]), ratio) if old.get("best_ratio") is not None else ratio
    newly_completed = passed and old.get("completed_at") is None
    update = {"user_id": user_id, "lesson_id": lesson_id, "practice_done": True, "best_ratio": best, "updated_at": _now()}
    if newly_completed:
        update["completed_at"] = _now()

    if answer_rows:
        writes.append(db.table("attempt_answers").insert(answer_rows).execute)
    writes.append(
        db.table("quiz_attempts")
        .update({"finished_at": _now(), "total": total, "correct": correct, "correct_ratio": ratio, "passed": passed})
        .eq("id", attempt_id)
        .execute
    )
    writes.append(db.table("lesson_progress").upsert(update, on_conflict="user_id,lesson_id").execute)
    parallel(*writes)
    if newly_completed:
        from app.modules.progress.activity import record

        record(user_id, lessons=1)  # BR20: hoàn thành 1 bài trong ngày thì tính chuỗi

    return {
        "attempt_id": attempt_id,
        "lesson_id": lesson_id,
        "total": total,
        "correct": correct,
        "correct_ratio": ratio,
        "pass_ratio": pass_ratio,
        "passed": passed,
        "newly_completed": newly_completed,
        "details": details,
    }


# ---------------------------------------------------------------- 3. sổ tay lỗi sai
def list_mistakes(user_id: str) -> list[dict]:
    db = get_admin_client()
    items = (
        db.table("mistake_items")
        .select("*")
        .eq("user_id", user_id)
        .is_("resolved_at", "null")
        .order("last_wrong_at", desc=True)
        .execute()
        .data
    )
    if not items:
        return []
    q_ids = [i["question_id"] for i in items]
    questions = {q["id"]: q for q in db.table("questions").select("*").in_("id", q_ids).execute().data}
    lesson_ids = list({q["lesson_id"] for q in questions.values() if q.get("lesson_id")})
    lessons = (
        {l["id"]: l for l in db.table("lessons").select("id,code").in_("id", lesson_ids).execute().data}
        if lesson_ids
        else {}
    )
    out = []
    for i in items:
        q = questions.get(i["question_id"])
        if not q:
            continue
        out.append(
            {
                "question_id": q["id"],
                "lesson_id": q.get("lesson_id"),
                "lesson_code": lessons.get(q.get("lesson_id"), {}).get("code"),
                "question_text": q["question_text"],
                "options": [{"key": o["key"], "text": o["text"], "explain": o.get("explain")} for o in q["options"]],
                "correct_key": q["correct_key"],
                "explanation": q["explanation"],
                "wrong_count": i["wrong_count"],
                "correct_streak": i["correct_streak"],
                "last_wrong_at": str(i["last_wrong_at"]),
            }
        )
    return out
