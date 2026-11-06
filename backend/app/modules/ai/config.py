"""Cấu hình AI đang áp dụng cho từng tính năng (UC29, BR17).

Bảng ai_configs lưu nhiều phiên bản; phiên bản lớn nhất có trạng thái active hoặc disabled là phiên bản đang áp dụng.
- active: dùng hạn mức daily_limit của phiên bản đó (để trống thì dùng mặc định).
- disabled: tắt AI cho tính năng, các module tự chuyển sang chế độ dự phòng.
Nhớ 60 giây để không phải đọc bảng mỗi lượt gọi; Admin lưu cấu hình mới thì xoá bộ nhớ ngay.
"""
import time

FEATURES = {
    "explain": {"name": "Giải thích lỗi sai", "unit": "lượt mỗi ngày", "default_limit": 30},
    "kaiwa": {"name": "AI Kaiwa", "unit": "phiên mỗi ngày", "default_limit": 3},
    "pronunciation": {"name": "Chấm phát âm", "unit": "lượt mỗi ngày", "default_limit": 50},
    "kanji": {"name": "Kanji: gợi nhớ, tra bằng ảnh", "unit": "lượt mỗi ngày", "default_limit": 30},
    "grammar": {"name": "Ngữ pháp: phân tích câu, so sánh mẫu", "unit": "lượt mỗi ngày", "default_limit": 30},
    "plan": {"name": "Kế hoạch học cá nhân", "unit": "lượt mỗi ngày", "default_limit": 5},
    "practice": {"name": "Sinh bài tập ôn", "unit": "bộ mỗi ngày", "default_limit": 10},
    "content_assist": {"name": "Trợ lý soạn bài (biên tập viên)", "unit": "lượt mỗi ngày", "default_limit": 100},
}
CACHE_SECONDS = 60
_cache: dict = {"at": 0.0, "rows": None}


def forget() -> None:
    _cache.update(at=0.0, rows=None)


def _current(db) -> dict[str, dict]:
    if _cache["rows"] is not None and time.monotonic() - _cache["at"] < CACHE_SECONDS:
        return _cache["rows"]
    try:
        rows = db.table("ai_configs").select("*").execute().data or []
    except Exception:  # bảng lỗi thì dùng mặc định, không làm hỏng tính năng học
        rows = []
    cur: dict[str, dict] = {}
    for r in rows:
        if r.get("status") in ("active", "disabled") and r["version"] > cur.get(r["feature"], {}).get("version", 0):
            cur[r["feature"]] = r
    _cache.update(at=time.monotonic(), rows=cur)
    return cur


def current(db, feature: str) -> dict | None:
    return _current(db).get(feature)


def daily_limit(db, feature: str) -> int:
    cfg = current(db, feature)
    if cfg and cfg.get("daily_limit") is not None:
        return int(cfg["daily_limit"])
    return FEATURES[feature]["default_limit"]


def enabled(db, feature: str) -> bool:
    cfg = current(db, feature)
    return not (cfg and cfg.get("status") == "disabled")
