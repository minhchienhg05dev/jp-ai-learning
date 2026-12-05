"""Test đăng ký, đăng nhập (UC03, UC04) với Supabase Auth giả."""
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from supabase_auth.errors import AuthApiError

from app.core.security import CurrentUser, get_current_user
from app.main import app
from app.modules.auth import service
from tests.fake_supabase import FakeSupabase


class FakeAuth:
    """Giả lập client.auth của Supabase: lưu tài khoản trong bộ nhớ."""

    def __init__(self, db: FakeSupabase, confirm_email: bool = False):
        self.db, self.confirm_email, self.users = db, confirm_email, {}
        self.reset_mails: list[tuple[str, dict]] = []
        self.signed_out: list[str] = []
        self.admin = SimpleNamespace(update_user_by_id=self._update_user, sign_out=self._sign_out)

    def get_user(self, token):
        for user, _ in self.users.values():
            if token == f"at-{user.id}":
                return SimpleNamespace(user=user)
        raise AuthApiError("invalid JWT", 401, "bad_jwt")

    def reset_password_for_email(self, email, options=None):
        self.reset_mails.append((email, options or {}))

    def _update_user(self, uid, attrs):
        for email, (user, pw) in list(self.users.items()):
            if user.id == uid:
                self.users[email] = (user, attrs.get("password", pw))
                return SimpleNamespace(user=user)
        raise AuthApiError("User not found", 404, "user_not_found")

    def _sign_out(self, jwt, scope="global"):
        self.signed_out.append(jwt)

    def _session(self, user):
        return SimpleNamespace(access_token=f"at-{user.id}", refresh_token=f"rt-{user.id}", expires_in=3600)

    def sign_up(self, data):
        email = data["email"]
        if email in self.users:
            raise AuthApiError("User already registered", 422, "user_already_exists")
        user = SimpleNamespace(id=f"u{len(self.users) + 1}", email=email, identities=[{}])
        self.users[email] = (user, data["password"])
        # trigger handle_new_user
        self.db.tables.setdefault("profiles", []).append(
            {"id": user.id, "display_name": data["options"]["data"]["display_name"], "role": "learner", "is_locked": False}
        )
        session = None if self.confirm_email else self._session(user)
        return SimpleNamespace(user=user, session=session)

    def sign_in_with_password(self, data):
        found = self.users.get(data["email"])
        if not found or found[1] != data["password"]:
            raise AuthApiError("Invalid login credentials", 400, "invalid_credentials")
        return SimpleNamespace(user=found[0], session=self._session(found[0]))

    def refresh_session(self, token):
        for user, _ in self.users.values():
            if token == f"rt-{user.id}":
                return SimpleNamespace(user=user, session=self._session(user))
        raise AuthApiError("Invalid Refresh Token", 400, "refresh_token_not_found")


@pytest.fixture
def ctx(monkeypatch):
    db = FakeSupabase()
    auth = FakeAuth(db)
    monkeypatch.setattr(service, "get_admin_client", lambda: db)
    monkeypatch.setattr(service, "get_auth_client", lambda: SimpleNamespace(auth=auth))
    yield TestClient(app), db, auth
    app.dependency_overrides.clear()


GOOD = {"email": "hv@gmail.com", "password": "Matkhau123", "display_name": "Minh", "accept_terms": True}


@pytest.mark.parametrize(
    "password, missing",
    [("abc", "ít nhất 8 ký tự"), ("matkhau123", "có chữ hoa"), ("MATKHAU123", "có chữ thường"), ("Matkhaumoi", "có chữ số")],
)
def test_password_rules(ctx, password, missing):
    client, _, _ = ctx
    r = client.post("/api/auth/register", json={**GOOD, "password": password})
    assert r.status_code == 422 and missing in r.json()["detail"]


def test_password_same_as_email():
    assert "không trùng email" in service.password_problems("Hv12345678", "hv12345678@gmail.com")


def test_must_accept_terms(ctx):
    client, _, _ = ctx
    r = client.post("/api/auth/register", json={**GOOD, "accept_terms": False})
    assert r.status_code == 422 and "Điều khoản" in r.json()["detail"]


def test_register_logs_in_and_saves_terms(ctx):
    client, db, _ = ctx
    r = client.post("/api/auth/register", json=GOOD)
    assert r.status_code == 201
    body = r.json()
    assert body["need_email_confirm"] is False
    assert body["session"]["user"] == {
        "id": "u1", "email": "hv@gmail.com", "display_name": "Minh", "role": "learner", "jlpt_goal": None, "avatar_url": None,
    }
    assert db.tables["profiles"][0]["terms_version"] == "1.0"


def test_register_with_email_confirmation(ctx):
    client, _, auth = ctx
    auth.confirm_email = True
    body = client.post("/api/auth/register", json=GOOD).json()
    assert body["need_email_confirm"] is True and body["session"] is None


def test_register_duplicate_email(ctx):
    client, _, _ = ctx
    client.post("/api/auth/register", json=GOOD)
    r = client.post("/api/auth/register", json=GOOD)
    assert r.status_code == 409


def test_invalid_email(ctx):
    client, _, _ = ctx
    assert client.post("/api/auth/register", json={**GOOD, "email": "khong-phai-email"}).status_code == 422


def test_login_ok_and_wrong_password(ctx):
    client, db, _ = ctx
    client.post("/api/auth/register", json=GOOD)
    r = client.post("/api/auth/login", json={"email": GOOD["email"], "password": GOOD["password"]})
    assert r.status_code == 200 and r.json()["access_token"] == "at-u1"
    # thông tin người dùng lấy từ hồ sơ đã đọc khi kiểm tra khoá, không đọc lại
    assert r.json()["user"]["display_name"] == "Minh" and r.json()["user"]["role"] == "learner"
    # ngày hoạt động ghi sau khi trả kết quả (BackgroundTasks), TestClient chờ xong mới trả về
    assert db.tables["profiles"][0]["last_active_date"]

    wrong = client.post("/api/auth/login", json={"email": GOOD["email"], "password": "Sai123456"})
    nobody = client.post("/api/auth/login", json={"email": "ai@gmail.com", "password": "Sai123456"})
    assert wrong.status_code == nobody.status_code == 401
    assert wrong.json()["detail"] == nobody.json()["detail"] == "Email hoặc mật khẩu không đúng"


def test_locked_account(ctx):
    client, db, _ = ctx
    client.post("/api/auth/register", json=GOOD)
    db.tables["profiles"][0]["is_locked"] = True
    r = client.post("/api/auth/login", json={"email": GOOD["email"], "password": GOOD["password"]})
    assert r.status_code == 403


def test_refresh(ctx):
    client, _, _ = ctx
    client.post("/api/auth/register", json=GOOD)
    assert client.post("/api/auth/refresh", json={"refresh_token": "rt-u1"}).status_code == 200
    assert client.post("/api/auth/refresh", json={"refresh_token": "sai"}).status_code == 401


def test_me_requires_token(ctx):
    client, _, _ = ctx
    assert client.get("/api/auth/me").status_code == 401


def test_me_returns_role(ctx):
    client, db, _ = ctx
    db.tables["profiles"] = [{"id": "u9", "display_name": "Biên tập", "role": "editor"}]
    app.dependency_overrides[get_current_user] = lambda: CurrentUser(id="u9", email="bt@gmail.com", role="editor")
    assert client.get("/api/auth/me").json()["role"] == "editor"


def test_learner_blocked_from_admin_api(ctx):
    client, _, _ = ctx
    app.dependency_overrides[get_current_user] = lambda: CurrentUser(id="u1", email=None, role="learner")
    assert client.get("/api/admin/content/summary").status_code == 403


@pytest.mark.parametrize(
    "code, message, http_status",
    [
        ("over_email_send_rate_limit", "email rate limit exceeded", 429),
        ("unexpected_failure", "Error sending confirmation email", 502),
        ("email_address_invalid", "Email address is invalid", 422),
    ],
)
def test_register_supabase_errors(ctx, monkeypatch, code, message, http_status):
    client, _, auth = ctx

    def fail(_data):
        raise AuthApiError(message, 400, code)

    monkeypatch.setattr(auth, "sign_up", fail)
    assert client.post("/api/auth/register", json=GOOD).status_code == http_status


# ---------------------------------------------------------------- Google
def test_google_url(ctx, monkeypatch):
    client, _, _ = ctx
    monkeypatch.setattr(service.settings, "supabase_url", "https://abc.supabase.co")
    monkeypatch.setattr(service.settings, "cors_origins", "http://localhost:5173")
    url = client.get("/api/auth/google/url").json()["url"]
    assert url.startswith("https://abc.supabase.co/auth/v1/authorize?provider=google")
    assert "redirect_to=http%3A%2F%2Flocalhost%3A5173%2Fdang-nhap%2Fgoogle" in url


class _AdminWithAuth:
    def __init__(self, db, users):
        self.db, self.users = db, users
        self.auth = SimpleNamespace(get_user=self._get_user)

    def _get_user(self, token):
        if token not in self.users:
            raise AuthApiError("invalid JWT", 401, "bad_jwt")
        return SimpleNamespace(user=self.users[token])

    def table(self, name):
        return self.db.table(name)


def test_google_complete_first_time(ctx, monkeypatch):
    client, db, _ = ctx
    gg = SimpleNamespace(id="g1", email="lan.nguyen@gmail.com",
                         user_metadata={"full_name": "Nguyễn Lan", "avatar_url": "https://img/a.png"})
    db.tables["profiles"] = [{"id": "g1", "display_name": "lan.nguyen", "role": "learner"}]
    monkeypatch.setattr(service, "get_admin_client", lambda: _AdminWithAuth(db, {"tok": gg}))
    r = client.post("/api/auth/oauth/complete", json={"access_token": "tok", "refresh_token": "rt"})
    assert r.status_code == 200
    assert r.json()["user"]["display_name"] == "Nguyễn Lan"
    prof = db.tables["profiles"][0]
    assert prof["terms_version"] == "1.0" and prof["avatar_url"] == "https://img/a.png"


def test_google_complete_bad_token(ctx, monkeypatch):
    client, db, _ = ctx
    monkeypatch.setattr(service, "get_admin_client", lambda: _AdminWithAuth(db, {}))
    r = client.post("/api/auth/oauth/complete", json={"access_token": "sai", "refresh_token": "rt"})
    assert r.status_code == 401


def test_token_checked_once_then_cached_and_revoked_on_logout(monkeypatch):
    """Token đã kiểm tra được nhớ tạm, request sau không hỏi lại Supabase; đăng xuất thì token cũ bị từ chối."""
    from app.core import security

    db = FakeSupabase()
    db.tables["profiles"] = [{"id": "u9", "role": "learner"}]
    calls = []

    def get_user(token):
        calls.append(token)
        return SimpleNamespace(user=SimpleNamespace(id="u9", email="a@b.vn"))

    signed_out = []
    db.auth = SimpleNamespace(get_user=get_user, admin=SimpleNamespace(sign_out=lambda jwt, scope: signed_out.append((jwt, scope))))
    monkeypatch.setattr(security, "get_admin_client", lambda: db)
    security.forget_token("tok-cache")
    client = TestClient(app)
    h = {"Authorization": "Bearer tok-cache"}
    monkeypatch.setattr(service, "get_admin_client", lambda: db)

    assert client.get("/api/auth/me", headers=h).status_code == 200
    assert client.get("/api/auth/me", headers=h).status_code == 200
    assert calls == ["tok-cache"]

    assert client.post("/api/auth/logout", headers=h).status_code == 204
    assert signed_out == [("tok-cache", "local")]  # Supabase được báo thu hồi phiên của thiết bị này
    r = client.get("/api/auth/me", headers=h)
    assert r.status_code == 401 and "đăng nhập lại" in r.json()["detail"]
    assert calls == ["tok-cache"]  # bị chặn ngay ở backend, không cần hỏi Supabase
    security._revoked.pop("tok-cache", None)
    security.forget_token("tok-cache")


def test_logout_survives_supabase_error(monkeypatch):
    """Supabase lỗi khi thu hồi phiên (token hết hạn, mất mạng) thì đăng xuất vẫn thành công và token vẫn bị chặn."""
    from app.core import security

    def boom(jwt, scope):
        raise RuntimeError("mất mạng")

    db = FakeSupabase()
    db.auth = SimpleNamespace(admin=SimpleNamespace(sign_out=boom))
    monkeypatch.setattr(service, "get_admin_client", lambda: db)
    client = TestClient(app)
    h = {"Authorization": "Bearer tok-loi"}
    assert client.post("/api/auth/logout", headers=h).status_code == 204
    assert client.get("/api/auth/me", headers=h).status_code == 401
    security._revoked.pop("tok-loi", None)


def test_revoked_token_kept_until_jwt_expiry():
    """Token bị thu hồi được giữ trong danh sách đúng bằng thời hạn còn lại của JWT."""
    import base64
    import json
    import time

    from app.core import security

    payload = base64.urlsafe_b64encode(json.dumps({"exp": int(time.time()) + 120}).encode()).decode().rstrip("=")
    token = f"h.{payload}.sig"
    assert 100 < security._seconds_left(token) <= 120
    assert security._seconds_left("khong-phai-jwt") == 3600.0
    security.revoke_token(token)
    assert security._is_revoked(token)
    security._revoked.pop(token, None)
