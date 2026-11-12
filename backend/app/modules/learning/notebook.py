"""Sổ từ cá nhân và tiến độ truyện đọc (khu Học tập: từ điển, truyện đọc, nghe chép chính tả).

Lưu trong bảng ai_items (migration 003) theo (người dùng, loại, khoá):
- kind "word": từ người học lưu từ từ điển hoặc từ truyện đọc; khoá là mặt chữ.
- kind "reader": kết quả câu hỏi đọc hiểu của từng truyện; khoá là mã truyện.
- kind "sentence": câu nghe chép chưa đúng hết; khoá là câu tiếng Nhật. Vào lịch ôn dạng "nghe câu".
- kind "dictation": thống kê nghe chép (khoá "stats").

Từ trong sổ từ và câu nghe chép sai tự vào lịch ôn tập ngắt quãng (srs_items loại 'note' / 'sentence',
migration 004), lần ôn đầu vào ngày hôm sau. Xoá từ khỏi sổ thì cũng bỏ khỏi lịch ôn.
"""
import re
from datetime import datetime, timezone

from fastapi import HTTPException, status

from app.modules.ai import common
from app.modules.progress import activity
from app.modules.srs import service as srs

MAX_WORDS = 2000
JP = re.compile(r"[぀-ヿ一-鿿々]")


def words(user_id: str) -> list[dict]:
    rows = common.get_items(user_id, "word")
    out = [{**r["content"], "w": r["key"], "saved_at": r.get("updated_at")} for r in rows]
    return sorted(out, key=lambda x: str(x.get("saved_at") or ""), reverse=True)


def save_word(user_id: str, w: str, r: str, vi: str, level: str | None, source: str | None) -> dict:
    w = w.strip()
    if not JP.search(w) or len(w) > 30:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Từ tiếng Nhật không hợp lệ")
    if len(common.get_items(user_id, "word")) >= MAX_WORDS and not common.get_items(user_id, "word", w):
        raise HTTPException(status.HTTP_409_CONFLICT, f"Sổ từ đã đủ {MAX_WORDS} từ, hãy xoá bớt từ đã thuộc")
    item = common.save_item(user_id, "word", w, {"r": r.strip()[:60], "vi": vi.strip()[:200], "level": level, "source": (source or "")[:60]})
    enrolled = srs.enroll_own(user_id, "note", item["id"])
    return {"w": w, **item["content"], "saved_at": item["updated_at"], "in_review": enrolled or None}


def remove_word(user_id: str, w: str) -> dict:
    for row in common.get_items(user_id, "word", w):
        srs.unenroll_own(user_id, "note", row["id"])
    common.delete_item(user_id, "word", w)
    return {"ok": True}


def reader_progress(user_id: str) -> dict:
    return {r["key"]: r["content"] for r in common.get_items(user_id, "reader")}


def save_reader(user_id: str, story_id: str, score: int, total: int, minutes: int) -> dict:
    if not re.fullmatch(r"[a-z0-9-]{2,40}", story_id) or not 0 <= score <= total <= 20:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Kết quả không hợp lệ")
    old = (common.get_items(user_id, "reader", story_id) or [{}])[0].get("content", {})
    best = max(score, old.get("best", 0))
    content = {"score": score, "best": best, "total": total, "times": old.get("times", 0) + 1, "at": datetime.now(timezone.utc).isoformat()}
    common.save_item(user_id, "reader", story_id, content)
    activity.record(user_id, minutes=max(0, min(minutes, 30)))
    return content


# ---------------------------------------------------------------- nghe chép chính tả
def save_dictation(user_id: str, ja: str, kana: str, vi: str, story: str | None, score: int, plays: int) -> dict:
    """Ghi kết quả một câu. Chưa đúng hết thì câu vào lịch ôn dạng "nghe câu" (lần đầu vào ngày mai)."""
    ja, kana = ja.strip(), kana.strip()
    if not JP.search(ja) or len(ja) > 120 or len(kana) > 200 or not 0 <= score <= 100:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Kết quả không hợp lệ")
    added = False
    if score < 100:
        item = common.save_item(user_id, "sentence", ja, {"ja": ja, "kana": kana, "vi": vi.strip()[:300], "story": (story or "")[:60]})
        added = srs.enroll_own(user_id, "sentence", item["id"])
    old = (common.get_items(user_id, "dictation", "stats") or [{}])[0].get("content", {})
    stats = {
        "done": int(old.get("done", 0)) + 1,
        "perfect": int(old.get("perfect", 0)) + (score == 100),
        "score_sum": int(old.get("score_sum", 0)) + score,
        "at": datetime.now(timezone.utc).isoformat(),
    }
    try:
        common.save_item(user_id, "dictation", "stats", stats)
    except HTTPException:
        pass
    activity.record(user_id, minutes=1)
    return {"in_review": added, "stats": {"done": stats["done"], "perfect": stats["perfect"], "avg": round(stats["score_sum"] / stats["done"])}}


def dictation_stats(user_id: str) -> dict:
    st = (common.get_items(user_id, "dictation", "stats") or [{}])[0].get("content", {})
    done = int(st.get("done", 0))
    return {"done": done, "perfect": int(st.get("perfect", 0)), "avg": round(int(st.get("score_sum", 0)) / done) if done else None}
