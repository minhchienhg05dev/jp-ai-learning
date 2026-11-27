"""Chặng chữ cái (Hiragana, Katakana) đứng đầu lộ trình N5 (migration 005).

Nội dung bài (bảng chữ, câu gợi nhớ, từ ví dụ, câu hỏi) cố định ở frontend (features/kana_course), nên backend chỉ lưu:
- kana_lesson_state: đang học tới bước nào của từng bài, để bấm quay lại hay tải lại trang vẫn học tiếp đúng chỗ.
- kana_progress: mức thuộc từng chữ. Chữ trả lời sai vào danh sách "Chữ cần ôn" riêng của chặng này,
  KHÔNG ghi vào sổ tay lỗi sai (mistake_items) hay lịch ôn tập (srs_items) của bài thường.
- lesson_progress: học xong bài (đạt ngưỡng của chặng ở bài kiểm tra cuối bài) thì đánh dấu hoàn thành để mở bài sau,
  giống bài thường.

Kết quả kiểm tra do trình duyệt chấm vì câu hỏi nằm ở frontend. Gian lận ở đây chỉ làm người học tự bỏ qua bài,
không ảnh hưởng người khác, nên chấp nhận được.
"""
import json
import re
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status

from app.core.supabase import get_admin_client
from app.modules.learning import service as learning
from app.modules.progress import activity
from app.modules.progress.activity import VN_TZ

# Hiragana ぁ-ゖ, Katakana ァ-ヺ (có ヴ), dấu kéo dài ー
KANA_RE = re.compile(r"[ぁ-ゖァ-ヺー]{1,3}")
MAX_STATE_CHARS = 16_000
# Số lần đúng liên tiếp -> bao lâu sau ôn lại
INTERVALS = {1: timedelta(days=1), 2: timedelta(days=3), 3: timedelta(days=7), 4: timedelta(days=14)}
LONGEST = timedelta(days=30)
MASTERED_STREAK = 3
SKIP_MIN_TOTAL = 20
SKIP_PASS_RATIO = 0.9


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _parse(ts) -> datetime | None:
    if not ts:
        return None
    dt = datetime.fromisoformat(str(ts).replace("Z", "+00:00"))
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def _kana_context(user_id: str, lesson_id: str) -> dict:
    """Bài chữ cái đã mở khoá của người dùng (403 nếu còn khoá, 404 nếu không có, 409 nếu là bài thường)."""
    ctx = learning.lesson_context(user_id, lesson_id)
    if (ctx["lesson"].get("kind") or "standard") != "kana":
        raise HTTPException(status.HTTP_409_CONFLICT, "Đây không phải bài chữ cái")
    return ctx


def _progress_out(p: dict) -> dict:
    return {
        "is_completed": p.get("completed_at") is not None,
        "best_ratio": float(p["best_ratio"]) if p.get("best_ratio") is not None else None,
    }


def _next_out(lesson: dict | None) -> dict | None:
    if not lesson:
        return None
    return {k: lesson.get(k) for k in ("id", "code", "title")} | {"kind": lesson.get("kind") or "standard"}


# ---------------------------------------------------------------- bước đang học
def get_state(user_id: str, lesson_id: str) -> dict:
    ctx = _kana_context(user_id, lesson_id)
    lesson, ms = ctx["lesson"], ctx["milestone"]
    rows = (
        get_admin_client()
        .table("kana_lesson_state")
        .select("*")
        .eq("user_id", user_id)
        .eq("lesson_id", lesson_id)
        .limit(1)
        .execute()
        .data
    )
    return {
        "lesson": {
            "id": lesson["id"],
            "code": lesson["code"],
            "title": lesson["title"],
            "description": lesson.get("description"),
            "order_no": lesson["order_no"],
            "milestone_title": ms.get("title"),
            "pass_ratio": float(ms.get("pass_ratio") or 0.8),
        },
        "state": rows[0]["state"] if rows else None,
        "progress": _progress_out(ctx["progress"]),
        "next_lesson": _next_out(ctx["next"]),
    }


def save_state(user_id: str, lesson_id: str, state: dict) -> dict:
    _kana_context(user_id, lesson_id)
    if len(json.dumps(state, ensure_ascii=False)) > MAX_STATE_CHARS:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Dữ liệu bước học quá lớn")
    now = _now().isoformat()
    get_admin_client().table("kana_lesson_state").upsert(
        {"user_id": user_id, "lesson_id": lesson_id, "state": state, "updated_at": now},
        on_conflict="user_id,lesson_id",
    ).execute()
    return {"ok": True, "updated_at": now}


# ---------------------------------------------------------------- mức thuộc từng chữ
def _same_vn_day(a: datetime | None, b: datetime) -> bool:
    return a is not None and a.astimezone(VN_TZ).date() == b.astimezone(VN_TZ).date()


def record_answers(user_id: str, items: list[dict], review: bool = False) -> dict:
    """Ghi kết quả từng chữ vào danh sách "Chữ cần ôn".

    - Sai: chuỗi đúng về 0, cần ôn ngay.
    - Đúng khi chữ đã tới hạn ôn (hoặc mới gặp lần đầu): chuỗi đúng +1, hẹn ôn lại sau 1, 3, 7, 14, 30 ngày.
    - Đúng khi chưa tới hạn: chỉ cộng số lần đúng. Nhờ vậy trả lời đúng nhiều lần trong một buổi học không biến
      chữ thành "đã thuộc"; muốn thuộc phải đúng qua 3 lần ôn cách ngày.
    - Chữ vừa sai trong hôm nay (giờ Việt Nam) mà trả lời đúng trong bài học thì vẫn ở lại danh sách tới hết ngày.
      Chỉ luyện đúng ở trang Chữ cần ôn (review = True) mới gỡ chữ đó ra.
    """
    for it in items:
        if not KANA_RE.fullmatch(it["kana"]):
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, f"Không phải chữ Kana: {it['kana']}")
    db = get_admin_client()
    rows = {r["kana"]: r for r in db.table("kana_progress").select("*").eq("user_id", user_id).execute().data}
    now = _now()
    changed: dict[str, dict] = {}
    for it in items:
        cur = changed.get(it["kana"]) or rows.get(it["kana"])
        correct = int((cur or {}).get("correct") or 0)
        wrong = int((cur or {}).get("wrong") or 0)
        streak = int((cur or {}).get("streak") or 0)
        due = _parse((cur or {}).get("due_at")) or now
        if not it["correct"]:
            wrong, streak, due = wrong + 1, 0, now
        else:
            correct += 1
            # streak = 0 và đã từng sai: lần trả lời gần nhất là sai (đúng thì chuỗi đã >= 1)
            wrong_today = cur is not None and streak == 0 and wrong > 0 and _same_vn_day(_parse(cur.get("last_seen_at")), now)
            if cur is None or (due <= now and (review or not wrong_today)):
                streak += 1
                due = now + INTERVALS.get(streak, LONGEST)
        changed[it["kana"]] = {
            "user_id": user_id,
            "kana": it["kana"],
            "correct": correct,
            "wrong": wrong,
            "streak": streak,
            "due_at": due.isoformat(),
            "last_seen_at": now.isoformat(),
        }
    db.table("kana_progress").upsert(list(changed.values()), on_conflict="user_id,kana").execute()
    activity.record(user_id, reviews=len(items))
    return {"saved": len(changed)}


def review(user_id: str) -> dict:
    """Chữ cần ôn: đã tới hạn ôn, chữ hay sai lên trước. Kèm số chữ đã gặp, đã thuộc, đang yếu."""
    rows = get_admin_client().table("kana_progress").select("*").eq("user_id", user_id).execute().data
    now = _now()
    due = [r for r in rows if (_parse(r.get("due_at")) or now) <= now]
    due.sort(key=lambda r: (-(int(r.get("wrong") or 0) - int(r.get("correct") or 0)), str(r.get("due_at"))))
    return {
        "due": [
            {k: r.get(k) for k in ("kana", "correct", "wrong", "streak", "due_at")}
            for r in due
        ],
        "stats": {
            "seen": len(rows),
            "mastered": sum(1 for r in rows if int(r.get("streak") or 0) >= MASTERED_STREAK),
            "weak": sum(1 for r in rows if int(r.get("wrong") or 0) > 0 and int(r.get("streak") or 0) == 0),
        },
    }


# ---------------------------------------------------------------- hoàn thành bài, bỏ qua chặng
def complete(user_id: str, lesson_id: str, ratio: float) -> dict:
    """Bài kiểm tra cuối bài chữ cái: đạt ngưỡng của chặng thì hoàn thành (mở bài sau) và xoá bước đang học."""
    ctx = _kana_context(user_id, lesson_id)
    p = ctx["progress"]
    pass_ratio = float(ctx["milestone"].get("pass_ratio") or 0.8)
    passed = ratio >= pass_ratio
    already = p.get("completed_at") is not None
    best = max(ratio, float(p["best_ratio"])) if p.get("best_ratio") is not None else ratio
    now = _now().isoformat()
    update = {"user_id": user_id, "lesson_id": lesson_id, "best_ratio": round(best, 3), "updated_at": now}
    if passed and not already:
        update["completed_at"] = now
    db = get_admin_client()
    db.table("lesson_progress").upsert(update, on_conflict="user_id,lesson_id").execute()
    if passed:
        db.table("kana_lesson_state").delete().eq("user_id", user_id).eq("lesson_id", lesson_id).execute()
    if passed and not already:
        activity.record(user_id, lessons=1)
    return {
        "passed": passed,
        "pass_ratio": pass_ratio,
        "progress": _progress_out({**p, **update}),
        "next_lesson": _next_out(ctx["next"]) if passed or already else None,
    }


def skip(user_id: str, correct: int, total: int) -> dict:
    """Test cho người đã biết chữ: từ 20 câu trở lên, đúng từ 90% thì hoàn thành cả chặng chữ cái."""
    if correct > total:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Số câu đúng lớn hơn tổng số câu")
    ratio = correct / total
    passed = total >= SKIP_MIN_TOTAL and ratio >= SKIP_PASS_RATIO
    opened = 0
    if passed:
        db = get_admin_client()
        _, _, lessons, progress = learning._load_roadmap(db, user_id)
        done = {p["lesson_id"] for p in progress if p.get("completed_at")}
        now = _now().isoformat()
        for lesson in lessons:
            if (lesson.get("kind") or "standard") == "kana" and lesson["id"] not in done:
                db.table("lesson_progress").upsert(
                    {"user_id": user_id, "lesson_id": lesson["id"], "completed_at": now, "updated_at": now},
                    on_conflict="user_id,lesson_id",
                ).execute()
                opened += 1
    return {
        "passed": passed,
        "ratio": round(ratio, 3),
        "need_ratio": SKIP_PASS_RATIO,
        "need_total": SKIP_MIN_TOTAL,
        "opened": opened,
    }
