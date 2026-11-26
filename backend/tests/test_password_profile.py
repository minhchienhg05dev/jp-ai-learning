"""Test UC05 (quên, đặt lại mật khẩu) và UC06 (hồ sơ, mục tiêu, đổi mật khẩu, xuất/xóa dữ liệu)."""
import io
import zipfile
from datetime import timedelta
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from app.core import security
from app.main import app
from app.modules.auth import service as auth_service
from app.modules.password import service as password_service
from app.modules.profile import service as profile_service
from app.modules.progress.activity import today_vn
from tests.fake_supabase import FakeSupabase
from tests.test_auth import FakeAuth

GOOD = {"email": "hoa@gmail.com", "password": "Matkhau123", "display_name": "Hoa", "accept_terms": True}


@pytest.fixture
def ctx(monkeypatch):
    db = FakeSupabase()
    auth = FakeAuth(db)
    admin = SimpleNamespace(auth=auth, table=db.table)
    for mod in (security, auth_service, password_service, profile_service):
        monkeypatch.setattr(mod, "get_admin_client", lambda: admin)
    for mod in (auth_service, password_service, profile_service):
        monkeypatch.setattr(mod, "get_auth_client", lambda: SimpleNamespace(auth=auth))
    password_service._sent.clear()
    client = TestClient(app)
    token = client.post("/api/auth/register", json=GOOD).json()["session"]["access_token"]
    yield client, db, auth, {"Authorization": f"Bearer {token}"}
    security.forget_user("u1")


def test_forgot_sends_mail_and_hides_unknown_email(ctx):
    client, _, auth, _ = ctx
    r1 = client.post("/api/auth/password/forgot", json={"email": GOOD["email"]})
    r2 = client.post("/api/auth/password/forgot", json={"email": "khongco@gmail.com"})
    assert r1.status_code == r2.status_code == 200
    assert r1.json() == r2.json()  # không lộ email nào đã đăng ký
    assert auth.reset_mails[0][1]["redirect_to"].endswith("/dat-lai-mat-khau")


def test_forgot_rate_limited(ctx):
    client, *_ = ctx
    codes = [client.post("/api/auth/password/forgot", json={"email": "a@gmail.com"}).status_code for _ in range(4)]
    assert codes == [200, 200, 200, 429]


def test_reset_changes_password_and_signs_out(ctx):
    client, _, auth, _ = ctx
    weak = client.post("/api/auth/password/reset", json={"access_token": "at-u1", "new_password": "abc"})
    assert weak.status_code == 422
    r = client.post("/api/auth/password/reset", json={"access_token": "at-u1", "new_password": "MoiMoi2026"})
    assert r.status_code == 200
    assert auth.signed_out == ["at-u1"]
    assert client.post("/api/auth/login", json={"email": GOOD["email"], "password": "MoiMoi2026"}).status_code == 200
    bad = client.post("/api/auth/password/reset", json={"access_token": "at-khong-hop-le", "new_password": "MoiMoi2026"})
    assert bad.status_code == 400


def test_profile_update_goal_and_validation(ctx):
    client, _, _, h = ctx
    exam = (today_vn() + timedelta(days=40)).isoformat()
    r = client.put("/api/profile/me", headers=h, json={"jlpt_goal": "N4", "exam_date": exam, "daily_minutes": 45, "reminder_time": "20:30", "reminder_channel": "browser"})
    body = r.json()
    assert r.status_code == 200 and body["jlpt_goal"] == "N4" and body["days_to_exam"] == 40 and body["reminder_time"] == "20:30"
    past = (today_vn() - timedelta(days=1)).isoformat()
    assert client.put("/api/profile/me", headers=h, json={"exam_date": past}).status_code == 422
    assert client.put("/api/profile/me", headers=h, json={"daily_minutes": 5}).status_code == 422
    assert client.put("/api/profile/me", headers=h, json={"display_name": "   "}).status_code == 422


def test_change_password_needs_current(ctx):
    client, _, _, h = ctx
    wrong = client.post("/api/profile/password", headers=h, json={"current_password": "Sai123456", "new_password": "MoiMoi2026"})
    assert wrong.status_code == 400
    ok = client.post("/api/profile/password", headers=h, json={"current_password": GOOD["password"], "new_password": "MoiMoi2026"})
    assert ok.status_code == 200


def test_export_and_delete_request(ctx):
    client, db, _, h = ctx
    db.tables["lesson_progress"] = [{"user_id": "u1", "lesson_id": "l1", "vocab_done": True}, {"user_id": "u2", "lesson_id": "l1"}]
    data = client.get("/api/profile/export", headers=h).json()
    assert data["profile"]["email"] == GOOD["email"] and len(data["lesson_progress"]) == 1
    z = zipfile.ZipFile(io.BytesIO(client.get("/api/profile/export?format=csv", headers=h).content))
    assert "lesson_progress.csv" in z.namelist() and "profile.csv" in z.namelist()

    req = client.post("/api/profile/delete-request", headers=h).json()
    assert req["delete_on"] == (today_vn() + timedelta(days=30)).isoformat()  # theo giờ Việt Nam
    assert client.delete("/api/profile/delete-request", headers=h).json()["delete_on"] is None
