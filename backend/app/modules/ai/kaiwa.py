"""AI Kaiwa - luyện hội thoại nhập vai (UC17, FR-25, FR-26, BR16, BR17).

- Mỗi học viên mỗi ngày tối đa 3 phiên, mỗi phiên tối đa 20 lượt (BR17).
- Có AI: AI nhập vai theo kịch bản, trả lời ở mức N5, nhận xét từng lượt, gợi ý 2 - 3 câu trả lời.
- Không có AI hoặc AI lỗi: chạy theo kịch bản soạn sẵn (kaiwa_data), vẫn có nhận xét và gợi ý (FR-34).
- Mọi câu do AI tạo gắn nhãn "ai_generated"; đầu ra AI đi qua bộ lọc an toàn trước khi trả về (BR16, UCA).
- Hội thoại không lưu trên máy chủ: trình duyệt gửi lại lịch sử mỗi lượt; nhật ký chỉ ghi số lượt, độ trễ (ai_logs).
"""
import json
import re
import time
from datetime import datetime, timezone

from fastapi import HTTPException, status

from app.core.supabase import get_admin_client
from app.modules.ai import config as ai_config
from app.modules.ai import provider
from app.modules.ai.kaiwa_data import SCENARIOS
from app.modules.ai.service import VN_TZ

SESSIONS_PER_DAY = 3  # mặc định; Admin đổi ở UC29 (ai_configs)
TURNS_PER_SESSION = 20
POLITE_ENDINGS = ("です", "ます", "ください", "ませんか", "ましょう", "でした", "ました", "ません", "します", "ですね", "ですか", "ますか")
BLOCKLIST = ("http://", "https://", "ばか", "死ね", "殺", "くそ")


def _now_ms() -> float:
    return time.monotonic()


def _log(db, user_id: str, feature: str, status_: str, started: float) -> None:
    db.table("ai_logs").insert(
        {"user_id": user_id, "feature": feature, "latency_ms": int((_now_ms() - started) * 1000), "status": status_}
    ).execute()


def _today_count(db, user_id: str, feature: str) -> int:
    start = datetime.now(VN_TZ).replace(hour=0, minute=0, second=0, microsecond=0).astimezone(timezone.utc).isoformat()
    rows = db.table("ai_logs").select("id").eq("user_id", user_id).eq("feature", feature).gte("created_at", start).execute().data
    return len(rows)


def _ai_on(db) -> bool:
    return provider.settings.ai_configured and ai_config.enabled(db, "kaiwa")


def _sessions_per_day(db) -> int:
    return ai_config.daily_limit(db, "kaiwa")


def _scenario(key: str) -> dict:
    s = SCENARIOS.get(key)
    if not s:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Không có tình huống này")
    return s


def scenarios(user_id: str) -> dict:
    db = get_admin_client()
    used = _today_count(db, user_id, "kaiwa_session")
    return {
        "ai_enabled": _ai_on(db),
        "sessions_per_day": _sessions_per_day(db),
        "sessions_left": max(0, _sessions_per_day(db) - used),
        "turns_per_session": TURNS_PER_SESSION,
        "scenarios": [
            {"key": k, "title": s["title"], "level": s["level"], "role": s["role"], "goal": s["goal"], "icon": s["icon"], "steps": len(s["steps"])}
            for k, s in SCENARIOS.items()
        ],
    }


def start(user_id: str, key: str) -> dict:
    s = _scenario(key)
    db = get_admin_client()
    limit = _sessions_per_day(db)
    if _today_count(db, user_id, "kaiwa_session") >= limit:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, f"Bạn đã dùng hết {limit} phiên Kaiwa hôm nay. Hẹn bạn ngày mai nhé!")
    _log(db, user_id, "kaiwa_session", "ok", _now_ms())
    first = s["steps"][0]
    return {
        "scenario": {"key": key, "title": s["title"], "role": s["role"], "goal": s["goal"]},
        "mode": "ai" if _ai_on(db) else "script",
        "reply": {**first["ai"], "ai_generated": False},
        "suggestions": first["suggest"],
        "turn_limit": TURNS_PER_SESSION,
    }


# ---------------------------------------------------------------- chấm theo kịch bản
def _script_feedback(step: dict, text: str) -> dict:
    t = text.strip()
    hit = any(e in t for e in step["expect"])
    polite = t.rstrip("。！？!?…. ").endswith(POLITE_ENDINGS) or len(t) <= 6
    if hit and polite:
        return {"ok": True, "comment": "Tốt! Câu trả lời đúng ý và lịch sự.", "correction": None}
    if hit:
        return {"ok": True, "comment": "Đúng ý rồi. Với người mới gặp, nên kết thúc câu bằng です／ます cho lịch sự.", "correction": None}
    return {"ok": False, "comment": f"Câu trả lời chưa khớp với câu hỏi. Thử theo mẫu: {step['hint']}", "correction": step["suggest"][0]["ja"]}


def _user_turns(history: list[dict]) -> list[str]:
    return [h["text"] for h in history if h.get("role") == "user"]


def _matched_steps(steps: list[dict], turns: list[str]) -> int:
    """Số bước kịch bản đã hoàn thành: duyệt lần lượt, câu chưa khớp ý thì vẫn ở bước đó."""
    matched = 0
    for t in turns:
        if matched < len(steps) and any(e in t for e in steps[matched]["expect"]):
            matched += 1
    return matched


def _safe(text: str) -> bool:
    return not any(b in text for b in BLOCKLIST)


def _parse_json(raw: str) -> dict | None:
    m = re.search(r"\{.*\}", raw, re.S)
    if not m:
        return None
    try:
        return json.loads(m.group(0))
    except json.JSONDecodeError:
        return None


def _ai_turn(s: dict, history: list[dict], text: str, step: dict | None) -> dict | None:
    system = (
        f"Bạn đóng vai {s['role']} trong tình huống '{s['title']}' để người Việt học tiếng Nhật cấp {s['level']} luyện hội thoại. "
        f"Mục tiêu của người học: {s['goal']}. Chỉ dùng từ vựng, ngữ pháp {s['level']}, câu ngắn, lịch sự (です/ます). "
        "Trả về DUY NHẤT một JSON: {\"reply_ja\": câu tiếp theo của nhân vật, \"reply_kana\": cách đọc hiragana của câu đó, "
        "\"reply_vi\": nghĩa tiếng Việt, \"feedback\": {\"ok\": true/false, \"comment\": nhận xét ngắn tiếng Việt về câu người học vừa nói "
        "(ngữ pháp, từ vựng, độ lịch sự), \"correction\": câu sửa lại bằng tiếng Nhật hoặc null}, \"suggestions\": [2 - 3 câu người học có thể "
        "đáp lại, mỗi câu {\"ja\", \"kana\", \"vi\"}], \"done\": true nếu cuộc hội thoại đã hoàn thành mục tiêu}. Không thêm chữ nào ngoài JSON."
    )
    convo = "\n".join(f"{'Nhân vật' if h['role'] == 'ai' else 'Người học'}: {h['text']}" for h in history[-16:])
    guide = f"\nGợi ý mạch kịch bản cho lượt tiếp theo: {step['ai']['ja']}" if step else "\nKịch bản đã hết, hãy chào kết thúc."
    raw = provider.ask(system, f"Hội thoại tới giờ:\n{convo}\nNgười học: {text}{guide}", max_tokens=700)
    data = _parse_json(raw)
    if not data or not data.get("reply_ja"):
        return None
    flat = json.dumps(data, ensure_ascii=False)
    if not _safe(flat):
        return {"blocked": True}
    fb = data.get("feedback") or {}
    return {
        "reply": {"ja": data["reply_ja"], "kana": data.get("reply_kana") or "", "vi": data.get("reply_vi") or "", "ai_generated": True},
        "feedback": {"ok": bool(fb.get("ok", True)), "comment": fb.get("comment") or "", "correction": fb.get("correction")},
        "suggestions": [x for x in (data.get("suggestions") or []) if isinstance(x, dict) and x.get("ja")][:3],
        "done": bool(data.get("done")),
    }


def turn(user_id: str, key: str, history: list[dict], text: str) -> dict:
    s = _scenario(key)
    text = text.strip()
    if not text:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Hãy nói hoặc gõ câu trả lời")
    n = len(_user_turns(history)) + 1
    if n > TURNS_PER_SESSION:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, f"Mỗi phiên tối đa {TURNS_PER_SESSION} lượt. Xem tổng kết rồi bắt đầu phiên mới nhé.")

    db = get_admin_client()
    steps = s["steps"]
    # bước kịch bản hiện tại: số câu trả lời đã khớp ý trước đó
    matched = _matched_steps(steps, _user_turns(history))
    cur = steps[min(matched, len(steps) - 1)]
    started = _now_ms()

    if _ai_on(db):
        try:
            nxt = steps[matched + 1] if matched + 1 < len(steps) else None
            out = _ai_turn(s, history, text, nxt)
            if out and not out.get("blocked"):
                _log(db, user_id, "kaiwa", "ok", started)
                return {**out, "mode": "ai", "turn": n, "turn_limit": TURNS_PER_SESSION}
            _log(db, user_id, "kaiwa", "blocked" if out else "error", started)
        except provider.AIUnavailable:
            _log(db, user_id, "kaiwa", "error", started)

    # dự phòng: theo kịch bản
    fb = _script_feedback(cur, text)
    if fb["ok"]:
        idx = min(matched, len(steps) - 1) + 1
        done = idx >= len(steps)
        nxt = s["closing"] if done else steps[idx]["ai"]
        sugg = [] if done else steps[idx]["suggest"]
    else:
        done, nxt, sugg = False, {"ja": "すみません、もう一度お願いします。", "kana": "すみません、もういちどおねがいします。", "vi": "Xin lỗi, bạn nói lại được không?"}, cur["suggest"]
    _log(db, user_id, "kaiwa", "fallback", started)
    return {"reply": {**nxt, "ai_generated": False}, "feedback": fb, "suggestions": sugg, "done": done, "mode": "script", "turn": n, "turn_limit": TURNS_PER_SESSION}


# ---------------------------------------------------------------- tổng kết 5 tiêu chí (FR-25)
CRITERIA = [("task", "Hoàn thành nhiệm vụ"), ("grammar", "Ngữ pháp"), ("vocabulary", "Từ vựng"), ("politeness", "Lịch sự"), ("fluency", "Trôi chảy")]


def summary(user_id: str, key: str, history: list[dict], used_suggestions: int) -> dict:
    s = _scenario(key)
    turns = _user_turns(history)
    if not turns:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Chưa có lượt nói nào")
    steps = s["steps"]
    matched = _matched_steps(steps, turns)
    task = min(1, matched / len(steps))
    polite = sum(1 for t in turns if t.rstrip("。！？!?…. ").endswith(POLITE_ENDINGS)) / len(turns)
    avg_len = sum(len(t) for t in turns) / len(turns)
    own = 1 - min(1, used_suggestions / max(1, len(turns)))
    scale = lambda x: max(1, min(5, round(1 + 4 * x)))  # noqa: E731
    scores = {
        "task": scale(task),
        "grammar": scale(0.5 * task + 0.5 * polite),
        "vocabulary": scale(min(1, avg_len / 14)),
        "politeness": scale(polite),
        "fluency": scale(0.5 * own + 0.5 * min(1, avg_len / 12)),
    }
    comments = [
        "Bạn đã đi hết các bước của tình huống." if task >= 1 else f"Bạn hoàn thành {matched}/{len(steps)} bước của tình huống.",
        "Câu nói lịch sự, đúng mực." if polite >= 0.7 else "Nhớ kết thúc câu bằng です／ます khi nói với người mới gặp, nhân viên cửa hàng.",
        "Thử tự đặt câu thay vì bấm gợi ý để tăng điểm trôi chảy." if own < 0.5 else "Bạn tự đặt câu khá tốt.",
    ]
    ai_note = None
    started = _now_ms()
    db = get_admin_client()
    if _ai_on(db):
        try:
            raw = provider.ask(
                "Bạn là giáo viên tiếng Nhật. Nhận xét ngắn (tối đa 60 từ, tiếng Việt) về phần hội thoại của người học: điểm tốt và 1 - 2 lỗi cần sửa kèm câu đúng.",
                "\n".join(f"{'Nhân vật' if h['role'] == 'ai' else 'Người học'}: {h['text']}" for h in history[-30:]),
                max_tokens=300,
            )
            if raw and _safe(raw):
                ai_note = raw.strip()
                _log(db, user_id, "kaiwa_summary", "ok", started)
        except provider.AIUnavailable:
            _log(db, user_id, "kaiwa_summary", "error", started)
    return {
        "criteria": [{"key": k, "name": n, "score": scores[k]} for k, n in CRITERIA],
        "average": round(sum(scores.values()) / len(scores), 1),
        "comments": comments,
        "ai_note": ai_note,
        "turns": len(turns),
    }
