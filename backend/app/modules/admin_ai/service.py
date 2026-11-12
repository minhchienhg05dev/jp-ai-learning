"""Giám sát và cấu hình AI (UC29, BR16, BR17).

- Tổng quan theo kỳ: số lượt, tỉ lệ thành công / dự phòng / lỗi / bị chặn, độ trễ p50 - p95, chi phí,
  đánh giá của học viên (hữu ích / sai), biểu đồ theo ngày, người dùng nhiều nhất, cảnh báo.
- Cấu hình: mỗi lần lưu tạo phiên bản mới (không sửa đè) để xem lại lịch sử; phiên bản mới nhất
  ở trạng thái active / disabled là phiên bản đang áp dụng (xem app/modules/ai/config.py).
"""
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta, timezone

from fastapi import HTTPException, status

from app.core.config import settings
from app.core.security import CurrentUser
from app.core.supabase import get_admin_client, parallel
from app.modules.ai import config as ai_config
from app.modules.ai import provider
from app.modules.progress.activity import VN_TZ, today_vn

# tên hiển thị của các loại lượt gọi trong ai_logs
LOG_FEATURES = {
    "explain": "Giải thích lỗi sai",
    "kaiwa_session": "Kaiwa - mở phiên",
    "kaiwa": "Kaiwa - lượt nói",
    "kaiwa_summary": "Kaiwa - nhận xét cuối",
    "pronunciation": "Chấm phát âm",
    "placement": "Test đầu vào",
    "kanji_mnemonic": "Kanji - câu chuyện gợi nhớ",
    "kanji_photo": "Kanji - tra bằng ảnh",
    "grammar_analyze": "Ngữ pháp - phân tích câu",
    "grammar_compare": "Ngữ pháp - so sánh mẫu",
    "plan": "Kế hoạch học cá nhân",
    "practice": "Sinh bài tập ôn",
    "content_questions": "Trợ lý soạn bài - câu hỏi",
    "content_examples": "Trợ lý soạn bài - câu ví dụ",
    "content_proofread": "Trợ lý soạn bài - rà soát",
}
ERROR_ALERT = 0.10    # cảnh báo khi tỉ lệ lỗi vượt 10%
LATENCY_ALERT = 8000  # hoặc p95 vượt 8 giây


def _day(ts: str | None) -> date | None:
    try:
        return datetime.fromisoformat(str(ts).replace("Z", "+00:00")).astimezone(VN_TZ).date() if ts else None
    except ValueError:
        return None


def _pct(values: list[int], q: float) -> int | None:
    if not values:
        return None
    v = sorted(values)
    return v[min(len(v) - 1, int(round(q * (len(v) - 1))))]


def overview(days: int) -> dict:
    db = get_admin_client()
    first = today_vn() - timedelta(days=days - 1)
    since = datetime.combine(first, datetime.min.time(), VN_TZ).astimezone(timezone.utc).isoformat()
    logs, configs = parallel(
        lambda: db.table("ai_logs").select("*").gte("created_at", since).execute().data,
        lambda: db.table("ai_configs").select("*").execute().data,
    )

    by_feature: dict[str, list[dict]] = defaultdict(list)
    for lg in logs:
        by_feature[lg["feature"]].append(lg)

    features = []
    alerts = []
    for f, rows in sorted(by_feature.items(), key=lambda kv: -len(kv[1])):
        st = Counter(r["status"] for r in rows)
        lat = [int(r["latency_ms"]) for r in rows if r.get("latency_ms") is not None and r["status"] == "ok"]
        rating = Counter(r.get("user_rating") for r in rows if r.get("user_rating"))
        err = (st["error"] + st["blocked"]) / len(rows)
        item = {
            "feature": f,
            "name": LOG_FEATURES.get(f, f),
            "calls": len(rows),
            "ok": st["ok"],
            "fallback": st["fallback"],
            "error": st["error"],
            "blocked": st["blocked"],
            "error_rate": round(err, 3),
            "p50_ms": _pct(lat, 0.5),
            "p95_ms": _pct(lat, 0.95),
            "cost_usd": round(sum(float(r.get("cost_usd") or 0) for r in rows), 4),
            "helpful": rating["helpful"],
            "wrong": rating["wrong"],
            "users": len({r.get("user_id") for r in rows if r.get("user_id")}),
        }
        features.append(item)
        if len(rows) >= 10 and err > ERROR_ALERT:
            alerts.append({"level": "err", "text": f"{item['name']}: {round(err * 100)}% lượt lỗi hoặc bị chặn trong kỳ."})
        if item["p95_ms"] and item["p95_ms"] > LATENCY_ALERT:
            alerts.append({"level": "warn", "text": f"{item['name']}: 5% lượt chậm nhất mất trên {item['p95_ms'] // 1000} giây."})
        if rating["wrong"] >= 3 and rating["wrong"] > rating["helpful"]:
            alerts.append({"level": "warn", "text": f"{item['name']}: học viên báo sai nhiều hơn báo hữu ích, nên xem lại prompt."})
        if st["blocked"]:
            alerts.append({"level": "info", "text": f"{item['name']}: bộ lọc an toàn đã chặn {st['blocked']} câu trả lời."})
    if not settings.ai_configured:
        alerts.insert(0, {"level": "info", "text": "Chưa cấu hình khoá AI trên máy chủ: mọi tính năng đang chạy chế độ dự phòng."})

    series = {(first + timedelta(days=i)).isoformat(): {"ok": 0, "fallback": 0, "error": 0} for i in range(days)}
    for lg in logs:
        d = _day(lg.get("created_at"))
        if d and d.isoformat() in series:
            key = "ok" if lg["status"] == "ok" else "fallback" if lg["status"] == "fallback" else "error"
            series[d.isoformat()][key] += 1

    per_user = Counter(lg.get("user_id") for lg in logs if lg.get("user_id"))
    top_ids = [u for u, _ in per_user.most_common(5)]
    names = {}
    if top_ids:
        names = {r["id"]: r.get("display_name") for r in db.table("profiles").select("id, display_name").in_("id", top_ids).execute().data}

    total = len(logs)
    st_all = Counter(lg["status"] for lg in logs)
    return {
        "days": days,
        "provider": {"name": settings.ai_provider or None, "model": provider.current_model() or None, "configured": settings.ai_configured},
        "totals": {
            "calls": total,
            "ok_rate": round(st_all["ok"] / total, 3) if total else None,
            "fallback": st_all["fallback"],
            "errors": st_all["error"] + st_all["blocked"],
            "cost_usd": round(sum(float(lg.get("cost_usd") or 0) for lg in logs), 4),
            "users": len(per_user),
        },
        "features": features,
        "daily": [{"day": d, **v} for d, v in series.items()],
        "top_users": [{"name": names.get(u) or "Học viên", "calls": n} for u, n in per_user.most_common(5)],
        "alerts": alerts,
        "configs": _config_view(configs),
    }


def _config_view(rows: list[dict]) -> list[dict]:
    out = []
    for f, meta in ai_config.FEATURES.items():
        versions = sorted((r for r in rows if r["feature"] == f), key=lambda r: -r["version"])
        cur = next((r for r in versions if r.get("status") in ("active", "disabled")), None)
        out.append(
            {
                "feature": f,
                "name": meta["name"],
                "unit": meta["unit"],
                "default_limit": meta["default_limit"],
                "enabled": not (cur and cur["status"] == "disabled"),
                "daily_limit": cur["daily_limit"] if cur and cur.get("daily_limit") is not None else meta["default_limit"],
                "version": cur["version"] if cur else 0,
                "note": ((cur or {}).get("params") or {}).get("note"),
                "history": [
                    {"version": r["version"], "status": r["status"], "daily_limit": r.get("daily_limit"),
                     "note": (r.get("params") or {}).get("note"), "created_at": r.get("created_at")}
                    for r in versions[:8]
                ],
            }
        )
    return out


def save_config(user: CurrentUser, feature: str, enabled: bool, daily_limit: int, note: str | None) -> dict:
    if feature not in ai_config.FEATURES:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Không có tính năng AI này")
    db = get_admin_client()
    rows = db.table("ai_configs").select("version").eq("feature", feature).execute().data
    version = max((r["version"] for r in rows), default=0) + 1
    row = {
        "feature": feature,
        "version": version,
        "model": settings.ai_model or None,
        "params": {"note": (note or "").strip() or None},
        "daily_limit": daily_limit,
        "status": "active" if enabled else "disabled",
        "created_by": user.id,
    }
    db.table("ai_configs").insert(row).execute()
    ai_config.forget()
    try:
        db.table("admin_audit").insert(
            {"actor_id": user.id, "target_id": None, "action": "ai_config", "detail": {"feature": feature, "version": version, "enabled": enabled, "daily_limit": daily_limit}}
        ).execute()
    except Exception:
        pass
    return next(c for c in _config_view(db.table("ai_configs").select("*").execute().data) if c["feature"] == feature)


# ---------------------------------------------------------------- kiểm tra kết nối
TEST_HINTS = {
    400: "Nhà cung cấp từ chối yêu cầu. Thường do khoá sai định dạng hoặc tên mô hình không hợp lệ.",
    401: "Khoá AI không hợp lệ. Kiểm tra lại AI_API_KEY trong file .env.",
    403: "Khoá AI không có quyền dùng mô hình này, hoặc đã bị thu hồi.",
    404: "Không tìm thấy mô hình. Kiểm tra AI_MODEL (ví dụ gemini-3.8-flash).",
    429: "Đã hết hạn mức của nhà cung cấp (gói miễn phí giới hạn số lượt mỗi phút / mỗi ngày). Thử lại sau hoặc bật thanh toán.",
}


def test_connection() -> dict:
    """Gọi thử AI một câu ngắn để biết khoá và tên mô hình có dùng được không. Không ghi vào ai_logs."""
    import time

    info = {"provider": settings.ai_provider or None, "model": provider.current_model() or None}
    if not settings.ai_configured:
        return {**info, "ok": False, "message": "Chưa điền AI_PROVIDER và AI_API_KEY trong file .env của máy chủ."}
    start = time.perf_counter()
    try:
        reply = provider.ask("Bạn là trợ lý kiểm tra kết nối. Trả lời đúng một từ.", "Dịch sang tiếng Việt, chỉ trả lời một từ: 猫", max_tokens=20)
    except provider.AIUnavailable as exc:
        ms = int((time.perf_counter() - start) * 1000)
        code = exc.http_status
        hint = TEST_HINTS.get(code) or (f"Nhà cung cấp báo lỗi HTTP {code}." if code else "Không gọi được nhà cung cấp (mất mạng hoặc quá thời gian chờ).")
        return {**info, "ok": False, "ms": ms, "http_status": code, "message": hint}
    ms = int((time.perf_counter() - start) * 1000)
    return {**info, "ok": True, "ms": ms, "reply": reply[:80], "message": f"AI trả lời sau {ms / 1000:.1f} giây."}
