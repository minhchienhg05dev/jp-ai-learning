"""AI giải thích lỗi sai (UC19).

Thứ tự:
  1. Có bản giải thích đã kiểm duyệt cho (câu hỏi, phương án đã chọn) trong ai_explanations -> dùng lại.
  2. Hết hạn mức trong ngày (BR17) -> báo 429.
  3. Gọi AI. AI tắt hoặc lỗi -> dự phòng: ghép lời giải thích có sẵn trong ngân hàng câu hỏi.
Mọi lượt gọi đều ghi ai_logs (Admin giám sát ở UC29).
"""
import time
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status

from app.core.config import settings
from app.core.supabase import get_admin_client
from app.modules.ai import config as ai_config
from app.modules.ai import provider

FEATURE = "explain"
VN_TZ = timezone(timedelta(hours=7))  # ngày tính theo giờ Việt Nam

SYSTEM_PROMPT = (
    "Bạn là trợ giảng tiếng Nhật cho người Việt học JLPT. Giải thích ngắn gọn bằng tiếng Việt (tối đa 120 từ): "
    "vì sao phương án người học chọn là sai, vì sao đáp án đúng là đúng, và quy tắc cần nhớ. "
    "Giữ nguyên chữ Nhật, kèm cách đọc hiragana trong ngoặc khi có Kanji. Không bịa thêm kiến thức ngoài câu hỏi."
)


def _log(db, user_id: str, status_: str, started: float) -> str | None:
    row = (
        db.table("ai_logs")
        .insert(
            {
                "user_id": user_id,
                "feature": FEATURE,
                "latency_ms": int((time.monotonic() - started) * 1000),
                "status": status_,
            }
        )
        .execute()
        .data
    )
    return row[0]["id"] if row else None


def _used_today(db, user_id: str) -> int:
    start = datetime.now(VN_TZ).replace(hour=0, minute=0, second=0, microsecond=0)
    res = (
        db.table("ai_logs")
        .select("id", count="exact")
        .eq("user_id", user_id)
        .eq("feature", FEATURE)
        .eq("status", "ok")
        .gte("created_at", start.isoformat())
        .execute()
    )
    return res.count or 0


def _option(q: dict, key: str | None) -> dict:
    return next((o for o in q["options"] if o["key"] == key), {})


def _fallback(q: dict, chosen_key: str | None) -> str:
    """Không có AI: ghép lời giải thích biên soạn sẵn (đã được kiểm duyệt)."""
    correct = _option(q, q["correct_key"])
    parts = []
    if chosen_key and chosen_key != q["correct_key"]:
        chosen = _option(q, chosen_key)
        parts.append(f"Bạn chọn {chosen_key}. {chosen.get('text', '')}: {chosen.get('explain') or 'chưa phù hợp.'}")
    parts.append(f"Đáp án đúng là {q['correct_key']}. {correct.get('text', '')}: {correct.get('explain') or ''}".strip())
    parts.append(q["explanation"])
    return "\n".join(p for p in parts if p)


def _prompt(q: dict, chosen_key: str | None) -> str:
    options = "\n".join(f"{o['key']}. {o['text']}" for o in q["options"])
    return (
        f"Câu hỏi: {q['question_text']}\n"
        + (f"Đoạn văn: {q['passage']}\n" if q.get("passage") else "")
        + f"Các phương án:\n{options}\n"
        f"Người học chọn: {chosen_key or '(bỏ trống)'}\n"
        f"Đáp án đúng: {q['correct_key']}\n"
        f"Lời giải thích của biên tập viên (tham khảo, phải nhất quán với nó): {q['explanation']}"
    )


def explain(user_id: str, question_id: str, chosen_key: str | None) -> dict:
    db = get_admin_client()
    rows = db.table("questions").select("*").eq("id", question_id).eq("status", "published").limit(1).execute().data
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy câu hỏi")
    q = rows[0]
    started = time.monotonic()

    # 1. Bản đã kiểm duyệt
    cached = (
        db.table("ai_explanations")
        .select("content")
        .eq("question_id", question_id)
        .eq("chosen_key", chosen_key or "")
        .limit(1)
        .execute()
        .data
    )
    if cached:
        return {"content": cached[0]["content"], "source": "cache", "ai_generated": True, "log_id": None}

    # 2. Hạn mức
    ai_on = settings.ai_configured and ai_config.enabled(db, FEATURE)  # Admin có thể tắt riêng tính năng này (UC29)
    limit = ai_config.daily_limit(db, FEATURE)  # BR17, mặc định 30 lượt mỗi ngày
    if ai_on and _used_today(db, user_id) >= limit:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Bạn đã dùng hết {limit} lượt giải thích bằng AI hôm nay. Xem lời giải thích có sẵn bên dưới nhé.",
        )

    # 3. Gọi AI, lỗi thì dự phòng
    try:
        if not ai_on:
            raise provider.AIUnavailable("AI tắt")
        content = provider.ask(SYSTEM_PROMPT, _prompt(q, chosen_key))
        if not content:
            raise provider.AIUnavailable("AI trả về rỗng")
        log_id = _log(db, user_id, "ok", started)
        return {"content": content, "source": "ai", "ai_generated": True, "log_id": log_id}
    except provider.AIUnavailable:
        _log(db, user_id, "fallback", started)
        return {"content": _fallback(q, chosen_key), "source": "fallback", "ai_generated": False, "log_id": None}


def rate(user_id: str, log_id: str, rating: str) -> None:
    db = get_admin_client()
    rows = db.table("ai_logs").select("user_id").eq("id", log_id).limit(1).execute().data
    if not rows or rows[0]["user_id"] != user_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy lượt giải thích")
    db.table("ai_logs").update({"user_rating": rating}).eq("id", log_id).execute()
