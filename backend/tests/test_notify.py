"""Test nhắc học qua thông báo (Web Push): đăng ký máy, gửi thử, gửi theo giờ đã chọn mỗi ngày một lần."""
from datetime import datetime

import pytest
from fastapi.testclient import TestClient

from app.core.security import CurrentUser, get_current_user
from app.main import app
from app.modules.ai import common
from app.modules.notify import service
from app.modules.progress import activity
from app.modules.srs import service as srs_service
from tests.fake_supabase import FakeSupabase

LEARNER = CurrentUser(id="u1", email="hv@test.vn", role="learner")
SUB = {"endpoint": "https://push.example.com/abc", "keys": {"p256dh": "BPk", "auth": "xyz"}}


@pytest.fixture
def ctx(monkeypatch):
    db = FakeSupabase()
    db.tables["profiles"] = [{"id": "u1", "role": "learner", "reminder_time": "20:00:00", "reminder_channel": "browser", "streak_count": 4}]
    db.tables["srs_items"] = [{"id": "s1", "user_id": "u1", "item_type": "vocabulary", "item_id": "v1", "due_at": "2020-01-01T00:00:00+00:00"}]
    db.tables["mistake_items"] = []
    db.tables["study_days"] = []
    for mod in (common, service, srs_service, activity):
        monkeypatch.setattr(mod, "get_admin_client", lambda: db)
    monkeypatch.setattr(service.settings, "vapid_public_key", "PUB")
    monkeypatch.setattr(service.settings, "vapid_private_key", "PRIV")
    sent = []
    monkeypatch.setattr(service, "_send_one", lambda sub, payload: sent.append((sub["endpoint"], payload)) or "ok")
    app.dependency_overrides[get_current_user] = lambda: LEARNER
    yield TestClient(app), db, sent, monkeypatch
    app.dependency_overrides.clear()


def _at(h, m=0, day=12):
    return datetime(2026, 11, day, h, m, tzinfo=activity.VN_TZ)


def test_subscribe_test_and_unsubscribe(ctx):
    c, db, sent, _ = ctx
    assert c.get("/api/notify/config").json() == {"enabled": True, "public_key": "PUB"}
    assert c.post("/api/notify/test").status_code == 409  # chưa có máy nào
    assert c.post("/api/notify/subscribe", json=SUB).json()["ok"] is True
    c.post("/api/notify/subscribe", json=SUB)  # đăng ký lại cùng máy: không nhân đôi
    assert c.get("/api/notify/me").json()["devices"] == 1
    assert c.post("/api/notify/test").json()["sent"] == 1 and sent[0][0] == SUB["endpoint"]
    bad = {**SUB, "endpoint": "http://khong-an-toan"}
    assert c.post("/api/notify/subscribe", json=bad).status_code == 422
    c.post("/api/notify/unsubscribe", json={"endpoint": SUB["endpoint"]})
    assert c.get("/api/notify/me").json()["devices"] == 0


def test_disabled_without_vapid(ctx):
    c, _, _, mp = ctx
    mp.setattr(service.settings, "vapid_private_key", "")
    assert c.get("/api/notify/config").json()["enabled"] is False
    assert c.post("/api/notify/subscribe", json=SUB).status_code == 503
    assert service.run_reminders(_at(20, 5)) == {"checked": 0, "sent": 0}


def test_reminder_window_once_per_day(ctx):
    c, db, sent, _ = ctx
    c.post("/api/notify/subscribe", json=SUB)
    assert service.run_reminders(_at(19, 55))["sent"] == 0  # chưa tới giờ
    r = service.run_reminders(_at(20, 5))
    assert r == {"checked": 1, "sent": 1}
    payload = sent[-1][1]
    assert "1 mục" in payload["body"] and "chuỗi 4 ngày" in payload["body"] and payload["url"] == "/on-tap"
    assert service.run_reminders(_at(20, 10))["sent"] == 0  # hôm nay gửi rồi
    assert service.run_reminders(_at(23, 30, day=13))["sent"] == 0  # quá 3 giờ: không gửi bù
    assert service.run_reminders(_at(20, 1, day=14))["sent"] == 1  # ngày khác gửi lại


def test_no_reminder_when_done_for_today(ctx):
    c, db, sent, _ = ctx
    c.post("/api/notify/subscribe", json=SUB)
    db.tables["srs_items"] = []
    db.tables["study_days"] = [{"user_id": "u1", "day": "2026-11-12", "minutes": 15, "reviews": 3, "lessons": 0}]
    assert service.run_reminders(_at(20, 5))["sent"] == 0 and not sent


def test_expired_subscription_removed(ctx):
    c, db, _, mp = ctx
    c.post("/api/notify/subscribe", json=SUB)
    mp.setattr(service, "_send_one", lambda sub, payload: "gone")
    assert service.run_reminders(_at(20, 5))["sent"] == 0
    assert c.get("/api/notify/me").json()["devices"] == 0
