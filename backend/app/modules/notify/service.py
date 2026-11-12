"""Nhắc học qua thông báo (Web Push, FR-09).

- Trình duyệt đăng ký nhận thông báo (service worker), đăng ký lưu ở ai_items kind "push", khoá là mã băm của endpoint.
  Một người có thể đăng ký nhiều máy (điện thoại, máy tính).
- Mỗi 5 phút máy chủ xem ai đến giờ nhắc (giờ Việt Nam, profiles.reminder_time, kênh "browser"):
  gửi một lần mỗi ngày, trong vòng 3 giờ sau giờ đã chọn (máy chủ tắt lâu thì không gửi bù lúc nửa đêm).
  Hôm nay đã học và không còn mục đến hạn thì không làm phiền.
- Đăng ký hết hạn (nhà cung cấp trả 404 / 410) thì tự xoá.
Khoá VAPID đặt trong .env (scripts/tao_khoa_vapid.py). Chưa có khoá thì toàn bộ phần này tắt.
"""
import asyncio
import hashlib
import json
import logging
from datetime import datetime, time, timedelta

from fastapi import HTTPException, status

from app.core.config import settings
from app.core.supabase import get_admin_client
from app.modules.ai import common
from app.modules.progress.activity import VN_TZ

log = logging.getLogger("ekigo.notify")
WINDOW = timedelta(hours=3)
MAX_DEVICES = 10


def _key(endpoint: str) -> str:
    return hashlib.sha256(endpoint.encode()).hexdigest()[:40]


def config() -> dict:
    return {"enabled": settings.push_configured, "public_key": settings.vapid_public_key or None}


def subscribe(user_id: str, sub: dict, ua: str = "") -> dict:
    if not settings.push_configured:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Máy chủ chưa bật thông báo nhắc học")
    endpoint = str(sub.get("endpoint") or "")
    keys = sub.get("keys") or {}
    if not endpoint.startswith("https://") or not keys.get("p256dh") or not keys.get("auth"):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Đăng ký thông báo không hợp lệ")
    mine = common.get_items(user_id, "push")
    if len(mine) >= MAX_DEVICES and not any(r["key"] == _key(endpoint) for r in mine):
        oldest = min(mine, key=lambda r: str(r.get("updated_at") or ""))
        common.delete_item(user_id, "push", oldest["key"])
    common.save_item(user_id, "push", _key(endpoint), {"endpoint": endpoint, "keys": {"p256dh": keys["p256dh"], "auth": keys["auth"]}, "ua": ua[:120]})
    return {"ok": True, "devices": min(len(mine) + 1, MAX_DEVICES)}


def unsubscribe(user_id: str, endpoint: str) -> dict:
    common.delete_item(user_id, "push", _key(endpoint))
    return {"ok": True}


def devices(user_id: str) -> int:
    return len(common.get_items(user_id, "push"))


def _send_one(sub: dict, payload: dict) -> str:
    """Gửi một thông báo. Trả về 'ok', 'gone' (đăng ký hết hạn, cần xoá) hoặc 'error'."""
    from pywebpush import WebPushException, webpush

    try:
        webpush(
            subscription_info={"endpoint": sub["endpoint"], "keys": sub["keys"]},
            data=json.dumps(payload, ensure_ascii=False),
            vapid_private_key=settings.vapid_private_key,
            vapid_claims={"sub": settings.vapid_subject},
            ttl=6 * 3600,
            timeout=10,
        )
        return "ok"
    except WebPushException as exc:
        code = getattr(exc.response, "status_code", None)
        return "gone" if code in (404, 410) else "error"
    except Exception:  # mạng lỗi: thử lại lần sau
        return "error"


def send_to_user(user_id: str, payload: dict) -> dict:
    sent = gone = 0
    for row in common.get_items(user_id, "push"):
        r = _send_one(row["content"], payload)
        if r == "ok":
            sent += 1
        elif r == "gone":
            gone += 1
            common.delete_item(user_id, "push", row["key"])
    return {"sent": sent, "removed": gone}


def send_test(user_id: str) -> dict:
    if not settings.push_configured:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Máy chủ chưa bật thông báo nhắc học")
    if not common.get_items(user_id, "push"):
        raise HTTPException(status.HTTP_409_CONFLICT, "Máy này chưa bật nhận thông báo")
    r = send_to_user(user_id, {"title": "Ekigo 駅語", "body": "Thông báo nhắc học đã bật. Hẹn gặp bạn đúng giờ nhé!", "url": "/on-tap", "tag": "ekigo-test"})
    if not r["sent"]:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "Không gửi được thông báo. Hãy tắt rồi bật lại nhận thông báo trên máy này.")
    return r


# ---------------------------------------------------------------- nhắc học theo giờ
def _message(db, user_id: str, today: str) -> dict | None:
    from app.modules.srs.service import due_count

    due = due_count(user_id)
    n = due["due"] + due["mistakes"]
    studied = db.table("study_days").select("minutes, reviews, lessons").eq("user_id", user_id).eq("day", today).limit(1).execute().data
    did = bool(studied and (studied[0].get("minutes") or studied[0].get("reviews") or studied[0].get("lessons")))
    if did and n == 0:
        return None  # hôm nay học rồi, không còn gì đến hạn: không làm phiền
    prof = db.table("profiles").select("streak_count").eq("id", user_id).limit(1).execute().data
    streak = int((prof[0] if prof else {}).get("streak_count") or 0)
    if n:
        body = f"Hôm nay có {n} mục đến hạn ôn, khoảng {max(1, round(n * 15 / 60))} phút."
    else:
        body = "Học 10 phút hôm nay để giữ nhịp nhé."
    if streak >= 2 and not did:
        body += f" Giữ chuỗi {streak} ngày của bạn!"
    return {"title": "Đến giờ học tiếng Nhật rồi", "body": body, "url": "/on-tap" if n else "/hoc", "tag": "ekigo-nhac-hoc"}


def run_reminders(now: datetime | None = None) -> dict:
    """Gửi nhắc học cho những ai đến giờ. Gọi lặp mỗi vài phút (vòng chạy nền hoặc cron)."""
    if not settings.push_configured:
        return {"checked": 0, "sent": 0}
    now = (now or datetime.now(VN_TZ)).astimezone(VN_TZ)
    today = now.date().isoformat()
    db = get_admin_client()
    rows = db.table("profiles").select("id, reminder_time, reminder_channel, is_locked").eq("reminder_channel", "browser").execute().data
    checked = sent = 0
    for p in rows:
        if not p.get("reminder_time") or p.get("is_locked"):
            continue
        t = time.fromisoformat(str(p["reminder_time"])[:5])
        at = datetime.combine(now.date(), t, tzinfo=VN_TZ)
        if not at <= now < at + WINDOW:
            continue
        checked += 1
        last = (common.get_items(p["id"], "reminder", "last") or [{}])[0].get("content", {})
        if last.get("day") == today:
            continue
        msg = _message(db, p["id"], today)
        result = send_to_user(p["id"], msg) if msg else {"sent": 0}
        try:
            common.save_item(p["id"], "reminder", "last", {"day": today, "sent": result["sent"], "skipped": msg is None})
        except HTTPException:
            pass
        sent += result["sent"]
    return {"checked": checked, "sent": sent}


async def reminder_loop() -> None:
    """Vòng chạy nền trong tiến trình backend: mỗi 5 phút kiểm tra một lần."""
    await asyncio.sleep(20)
    while True:
        try:
            r = await asyncio.to_thread(run_reminders)
            if r["sent"]:
                log.info("Đã gửi %s thông báo nhắc học", r["sent"])
        except Exception:  # không để lỗi một lần làm dừng hẳn vòng nhắc
            log.exception("Lỗi khi gửi nhắc học")
        await asyncio.sleep(300)
