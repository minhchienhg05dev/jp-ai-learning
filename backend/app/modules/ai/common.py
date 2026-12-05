"""Hàm dùng chung cho các tính năng AI mới (UC16, UC19 - UC22, UC24).

Mỗi tính năng AI đều đi theo một khuôn:
1. Kiểm tra AI có bật cho tính năng đó không (Admin bật / tắt ở UC29) và còn hạn mức hôm nay không (BR17).
2. Gọi AI, đòi kết quả dạng JSON; trả lời không đúng khuôn hoặc chứa nội dung không an toàn thì bỏ.
3. AI tắt / lỗi / bị chặn: dùng kết quả dự phòng soạn từ dữ liệu khoá học, ghi rõ nguồn cho người học (BR16).
4. Ghi nhật ký ai_logs (ok / fallback / error / blocked) để Admin theo dõi.
"""
import json
import re
import time
from datetime import datetime, timezone

from fastapi import HTTPException, status

from app.core.supabase import get_admin_client
from app.modules.ai import config as ai_config
from app.modules.ai import provider
from app.modules.progress.activity import VN_TZ

# Chặn đường link và từ thô tục. Dùng biểu thức để không chặn nhầm từ thường (ばかり "chỉ toàn" chứa ばか)
BLOCKLIST = re.compile(r"https?://|ばか(?!り)|バカ|馬鹿|死ね|殺す|くそ|クソ|địt|đụ")
# Hạn mức tính chung cho mọi loại lượt gọi thuộc cùng một tính năng
LOG_GROUPS = {
    "kanji": ("kanji_mnemonic", "kanji_photo"),
    "grammar": ("grammar_analyze", "grammar_compare"),
    "content_assist": ("content_questions", "content_examples", "content_proofread"),
}


def now_ms() -> float:
    return time.monotonic()


def log(db, user_id: str | None, feature: str, status_: str, started: float) -> None:
    try:
        db.table("ai_logs").insert(
            {"user_id": user_id, "feature": feature, "latency_ms": int((now_ms() - started) * 1000), "status": status_}
        ).execute()
    except Exception:  # nhật ký hỏng không được làm hỏng tính năng học
        pass


def today_count(db, user_id: str, features: tuple[str, ...]) -> int:
    start = datetime.now(VN_TZ).replace(hour=0, minute=0, second=0, microsecond=0).astimezone(timezone.utc).isoformat()
    rows = db.table("ai_logs").select("feature").eq("user_id", user_id).gte("created_at", start).execute().data
    return sum(1 for r in rows if r["feature"] in features)


def ai_on(db, feature: str) -> bool:
    return provider.settings.ai_configured and ai_config.enabled(db, feature)


def check_quota(db, user_id: str, feature: str) -> None:
    """Hết hạn mức thì báo 429. Chỉ tính các lượt thật sự gọi AI (ok, error, blocked), không tính lượt dự phòng."""
    limit = ai_config.daily_limit(db, feature)
    start = datetime.now(VN_TZ).replace(hour=0, minute=0, second=0, microsecond=0).astimezone(timezone.utc).isoformat()
    rows = db.table("ai_logs").select("feature, status").eq("user_id", user_id).gte("created_at", start).execute().data
    names = LOG_GROUPS.get(feature, (feature,))
    used = sum(1 for r in rows if r["feature"] in names and r["status"] != "fallback")
    if used >= limit:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            f"Bạn đã dùng hết {limit} lượt AI cho mục này hôm nay. Phần gợi ý có sẵn vẫn dùng được, mai AI sẽ mở lại.",
        )


def parse_json(raw: str):
    """Lấy khối JSON đầu tiên trong câu trả lời của AI (AI hay bọc thêm chữ hoặc ```json)."""
    m = re.search(r"(\{.*\}|\[.*\])", raw, re.S)
    if not m:
        return None
    try:
        return json.loads(m.group(1))
    except json.JSONDecodeError:
        return None


def safe(value) -> bool:
    return not BLOCKLIST.search(json.dumps(value, ensure_ascii=False).lower())


def ask_json(db, user_id: str, feature: str, log_name: str, system: str, prompt: str, *, max_tokens: int = 900, image=None, check=None):
    """Gọi AI và trả về JSON đã kiểm tra, hoặc None nếu nên dùng dự phòng. Đã ghi nhật ký."""
    if not ai_on(db, feature):
        return None
    check_quota(db, user_id, feature)
    started = now_ms()
    try:
        raw = provider.ask(system, prompt, max_tokens=max_tokens, image=image)
    except provider.AIUnavailable:
        log(db, user_id, log_name, "error", started)
        return None
    data = parse_json(raw)
    if data is None or (check and not check(data)):
        log(db, user_id, log_name, "error", started)
        return None
    if not safe(data):
        log(db, user_id, log_name, "blocked", started)
        return None
    log(db, user_id, log_name, "ok", started)
    return data


# ------------------------------------------------------------- lưu kết quả của người học (bảng ai_items)
def save_item(user_id: str, kind: str, key: str, content: dict, item_id: str | None = None) -> dict:
    """Lưu / cập nhật một mục (câu chuyện gợi nhớ, kế hoạch học...) theo (người dùng, loại, khoá).
    item_id: id của mục đã đọc được trước đó thì cập nhật thẳng, khỏi tìm lại (bớt một lượt đi mạng)."""
    db = get_admin_client()
    now = datetime.now(timezone.utc).isoformat()
    try:
        if item_id:
            db.table("ai_items").update({"content": content, "updated_at": now}).eq("id", item_id).eq("user_id", user_id).execute()
            return {"id": item_id, "kind": kind, "key": key, "content": content, "updated_at": now}
        rows = db.table("ai_items").select("id").eq("user_id", user_id).eq("kind", kind).eq("key", key).execute().data
        if rows:
            db.table("ai_items").update({"content": content, "updated_at": now}).eq("id", rows[0]["id"]).execute()
            return {"id": rows[0]["id"], "kind": kind, "key": key, "content": content, "updated_at": now}
        row = db.table("ai_items").insert({"user_id": user_id, "kind": kind, "key": key, "content": content, "updated_at": now}).execute().data[0]
        return {"id": row["id"], "kind": kind, "key": key, "content": content, "updated_at": now}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Chưa lưu được: cần chạy migration 003 trên Supabase") from exc


def get_items(user_id: str, kind: str, key: str | None = None) -> list[dict]:
    try:
        q = get_admin_client().table("ai_items").select("*").eq("user_id", user_id).eq("kind", kind)
        if key is not None:
            q = q.eq("key", key)
        return q.execute().data or []
    except Exception:  # chưa có bảng: coi như chưa lưu gì
        return []


def delete_item(user_id: str, kind: str, key: str) -> None:
    try:
        get_admin_client().table("ai_items").delete().eq("user_id", user_id).eq("kind", kind).eq("key", key).execute()
    except Exception:
        pass
