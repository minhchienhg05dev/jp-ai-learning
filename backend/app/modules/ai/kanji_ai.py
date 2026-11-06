"""Kanji với AI (UC20, UC21).

UC21 Câu chuyện gợi nhớ: ghép nghĩa các bộ phận của chữ thành một hình ảnh dễ nhớ, kèm âm Hán Việt.
  Thứ tự ưu tiên: câu chuyện người học tự lưu > câu chuyện biên tập viên đã duyệt (cột kanji.mnemonic)
  > AI viết (có nhãn AI) > gợi ý tự động ghép từ bộ phận (khi AI tắt). Người học sửa và lưu lại được.
UC20.2 Tra Kanji bằng ảnh chụp: AI đọc ảnh, trả về các chữ Kanji nhìn thấy. Tra bằng nét vẽ (UC20.1, UC20.2)
  chạy hoàn toàn trên trình duyệt bằng dữ liệu nét KanjiVG nên không tốn lượt AI.
"""
import base64
import re

from fastapi import HTTPException, status

from app.core.supabase import get_admin_client
from app.modules.ai import common

KANJI_RE = re.compile(r"[一-鿿㐀-䶿々]")
MAX_IMAGE_BYTES = 2_500_000

MNEMONIC_SYSTEM = (
    "Bạn là giáo viên tiếng Nhật cho người Việt, chuyên đặt câu chuyện gợi nhớ chữ Kanji. "
    "Dùng đúng các bộ phận được cho (không bịa thêm bộ phận), ghép nghĩa của chúng thành MỘT hình ảnh cụ thể, "
    "ngắn gọn, dễ hình dung, lành mạnh, dẫn tới nghĩa của chữ; nhắc âm Hán Việt nếu có. "
    "Chỉ trả về JSON: {\"story\": \"<tối đa 3 câu tiếng Việt>\", \"breakdown\": [{\"part\": \"<bộ phận>\", \"meaning\": \"<nghĩa ngắn>\"}], "
    "\"tip\": \"<một mẹo ngắn để nhớ cách đọc, có thể để trống>\"}"
)

PHOTO_SYSTEM = (
    "Bạn đọc chữ tiếng Nhật trong ảnh. Chỉ trả về JSON: {\"text\": \"<toàn bộ chữ tiếng Nhật đọc được>\", "
    "\"kanji\": [\"<từng chữ Kanji xuất hiện, theo thứ tự, không lặp>\"]}. Ảnh không có chữ Nhật thì trả {\"text\": \"\", \"kanji\": []}."
)


def _course_kanji(db, ch: str) -> dict | None:
    try:
        rows = db.table("kanji").select("character, han_viet, meaning_vi, mnemonic, on_reading, kun_reading").eq("character", ch).execute().data
    except Exception:
        return None
    return rows[0] if rows else None


def _template_story(ch: str, hv: str | None, meaning: str, parts: list[dict]) -> dict:
    named = [p for p in parts if p.get("name")]
    if len(named) >= 2:
        pieces = ", ".join(f"{p['c']} ({p['name']})" for p in named)
        images = " và ".join(p["name"] for p in named)
        story = f"{ch} ghép từ {pieces}. Hãy tưởng tượng {images} đặt cạnh nhau thành một cảnh gợi đến “{meaning}”."
    elif len(named) == 1:
        p = named[0]
        story = f"{ch} có bộ {p['c']} ({p['name']}). Hãy hình dung {p['name']} trong một cảnh gắn với “{meaning}”."
    else:
        story = f"{ch} nghĩa là “{meaning}”. Nhìn kỹ hình chữ và tự đặt một hình ảnh gắn với nghĩa này."
    if hv:
        story += f" Đọc Hán Việt là {hv.upper()}."
    return {
        "story": story,
        "breakdown": [{"part": p["c"], "meaning": p.get("name") or ""} for p in parts],
        "tip": "Gợi ý tự động ghép từ bộ phận của chữ. Hãy sửa thành câu chuyện của riêng bạn rồi bấm Lưu, sẽ dễ nhớ hơn nhiều.",
    }


def mnemonic(user_id: str, ch: str, hv: str | None, meaning: str | None, parts: list[dict], use_ai: bool = True) -> dict:
    if not KANJI_RE.fullmatch(ch or ""):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Hãy chọn đúng một chữ Kanji")
    db = get_admin_client()
    course = _course_kanji(db, ch)
    hv = hv or (course or {}).get("han_viet")
    meaning = meaning or (course or {}).get("meaning_vi") or ""
    parts = [{"c": p.get("c", "")[:4], "name": (p.get("name") or "")[:40]} for p in parts[:6] if p.get("c")]
    saved = common.get_items(user_id, "mnemonic", ch)
    out = {
        "kanji": ch,
        "han_viet": hv,
        "meaning": meaning,
        "saved": saved[0]["content"].get("story") if saved else None,
        "course": (course or {}).get("mnemonic"),
    }
    started = common.now_ms()
    data = None
    if use_ai:
        prompt = (
            f"Chữ: {ch}\nHán Việt: {hv or 'không rõ'}\nNghĩa: {meaning or 'không rõ'}\n"
            f"Bộ phận: {', '.join(p['c'] + (' = ' + p['name'] if p['name'] else '') for p in parts) or 'không tách được'}"
        )
        data = common.ask_json(
            db, user_id, "kanji", "kanji_mnemonic", MNEMONIC_SYSTEM, prompt, max_tokens=400,
            check=lambda d: isinstance(d, dict) and isinstance(d.get("story"), str) and 10 <= len(d["story"]) <= 600,
        )
    if data:
        out.update(story=data["story"].strip(), breakdown=data.get("breakdown") or [], tip=(data.get("tip") or "").strip(), source="ai", ai_generated=True)
    else:
        if use_ai:
            common.log(db, user_id, "kanji_mnemonic", "fallback", started)
        out.update(**_template_story(ch, hv, meaning, parts), source="template", ai_generated=False)
    return out


def saved_list(user_id: str) -> list[dict]:
    rows = common.get_items(user_id, "mnemonic")
    return sorted(
        ({"kanji": r["key"], "story": r["content"].get("story", ""), "updated_at": r.get("updated_at")} for r in rows),
        key=lambda r: str(r["updated_at"] or ""),
        reverse=True,
    )


def save(user_id: str, ch: str, story: str) -> dict:
    story = story.strip()
    if not KANJI_RE.fullmatch(ch or ""):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Hãy chọn đúng một chữ Kanji")
    if not 3 <= len(story) <= 600:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Câu chuyện dài từ 3 đến 600 ký tự")
    item = common.save_item(user_id, "mnemonic", ch, {"story": story})
    return {"kanji": ch, "story": story, "updated_at": item["updated_at"]}


def remove(user_id: str, ch: str) -> dict:
    common.delete_item(user_id, "mnemonic", ch)
    return {"ok": True}


def read_photo(user_id: str, data_url: str) -> dict:
    m = re.match(r"data:(image/(?:jpeg|png|webp));base64,(.+)$", data_url or "", re.S)
    if not m:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Ảnh phải là JPEG, PNG hoặc WebP")
    try:
        raw = base64.b64decode(m.group(2), validate=True)
    except ValueError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Ảnh bị hỏng") from exc
    if len(raw) > MAX_IMAGE_BYTES:
        raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "Ảnh quá lớn, hãy chụp gần hơn hoặc cắt bớt")
    db = get_admin_client()
    if not common.ai_on(db, "kanji"):
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Đọc chữ từ ảnh cần AI mà AI đang tắt. Bạn vẫn tra được bằng cách vẽ chữ ở ô bên cạnh.",
        )
    data = common.ask_json(
        db, user_id, "kanji", "kanji_photo", PHOTO_SYSTEM, "Đọc chữ trong ảnh này.", max_tokens=400,
        image=(m.group(1), m.group(2)), check=lambda d: isinstance(d, dict) and isinstance(d.get("kanji"), list),
    )
    if data is None:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "AI chưa đọc được ảnh này. Thử chụp rõ, đủ sáng, chữ nằm giữa khung.")
    found = list(dict.fromkeys(c for c in "".join(str(k) for k in data["kanji"]) if KANJI_RE.fullmatch(c)))[:30]
    text = str(data.get("text") or "")[:300]
    return {"kanji": found, "text": text, "ai_generated": True}
