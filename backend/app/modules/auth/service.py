"""Đăng ký, đăng nhập, làm mới phiên (UC03, UC04).

- Mật khẩu kiểm tra theo BR01 trước khi gửi sang Supabase Auth.
- Supabase Auth lo băm mật khẩu và cấp token; hồ sơ (profiles) do trigger handle_new_user tự tạo.
- Đăng nhập sai luôn báo một câu chung, không cho biết sai email hay sai mật khẩu.
"""
import logging
import re
from datetime import datetime, timedelta, timezone

from urllib.parse import urlencode

from fastapi import HTTPException, status
from supabase_auth.errors import AuthApiError, AuthError

from app.core.config import settings
from app.core.supabase import get_admin_client, get_auth_client

logger = logging.getLogger("uvicorn.error")

TERMS_VERSION = "1.0"
VN_TZ = timezone(timedelta(hours=7))
LOGIN_FAILED = "Email hoặc mật khẩu không đúng"


def password_problems(password: str, email: str) -> list[str]:
    """BR01: tối thiểu 8 ký tự, có chữ hoa, chữ thường, chữ số, không trùng email."""
    problems = []
    if len(password) < 8:
        problems.append("ít nhất 8 ký tự")
    if not re.search(r"[A-Z]", password):
        problems.append("có chữ hoa")
    if not re.search(r"[a-z]", password):
        problems.append("có chữ thường")
    if not re.search(r"\d", password):
        problems.append("có chữ số")
    local = email.split("@")[0].lower()
    if password.lower() in {email.lower(), local}:
        problems.append("không trùng email")
    return problems


def _profile(user_id: str) -> dict:
    rows = get_admin_client().table("profiles").select("*").eq("id", user_id).limit(1).execute().data
    return rows[0] if rows else {}


def _me(user_id: str, email: str | None) -> dict:
    return _user_out(user_id, email, _profile(user_id))


def _user_out(user_id: str, email: str | None, p: dict) -> dict:
    return {
        "id": user_id,
        "email": email,
        "display_name": p.get("display_name"),
        "role": p.get("role", "learner"),
        "jlpt_goal": p.get("jlpt_goal"),
        "avatar_url": p.get("avatar_url"),
    }


def _session_out(session, user, profile: dict | None = None) -> dict:
    """profile: hồ sơ đã đọc sẵn thì truyền vào để khỏi đọc lại (mỗi lần đọc ~270 ms)."""
    return {
        "access_token": session.access_token,
        "refresh_token": session.refresh_token,
        "expires_in": session.expires_in or 3600,
        "user": _me(user.id, user.email) if profile is None else _user_out(user.id, user.email, profile),
    }


def touch_last_active(user_id: str) -> None:
    get_admin_client().table("profiles").update(
        {"last_active_date": datetime.now(VN_TZ).date().isoformat()}
    ).eq("id", user_id).execute()


# Lỗi Supabase Auth hay gặp khi đăng ký -> câu báo cho người dùng
SIGNUP_ERRORS = {
    "user_already_exists": (409, "Email này đã được đăng ký"),
    "email_exists": (409, "Email này đã được đăng ký"),
    "over_email_send_rate_limit": (429, "Hệ thống tạm thời gửi quá nhiều email, vui lòng thử lại sau ít phút"),
    "over_request_rate_limit": (429, "Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút"),
    "email_address_invalid": (422, "Email không hợp lệ hoặc không được chấp nhận"),
    "email_address_not_authorized": (422, "Hệ thống chưa gửi được email tới địa chỉ này"),
    "weak_password": (422, "Mật khẩu quá yếu, hãy chọn mật khẩu khác"),
    "signup_disabled": (403, "Hệ thống đang tạm khoá đăng ký"),
}


def _signup_error(exc: AuthError) -> HTTPException:
    code = getattr(exc, "code", None)
    message = str(getattr(exc, "message", exc))
    # Ghi lý do thật ra Terminal của backend để người làm biết đường sửa
    logger.warning("Supabase sign_up lỗi: code=%s status=%s message=%s", code, getattr(exc, "status", None), message)
    if code in SIGNUP_ERRORS:
        http_status, text = SIGNUP_ERRORS[code]
        return HTTPException(http_status, text)
    if "already" in message.lower():
        return HTTPException(status.HTTP_409_CONFLICT, "Email này đã được đăng ký")
    if "sending" in message.lower() and "email" in message.lower():
        return HTTPException(status.HTTP_502_BAD_GATEWAY, "Không gửi được email xác thực, vui lòng thử lại sau")
    return HTTPException(status.HTTP_400_BAD_REQUEST, "Không đăng ký được, vui lòng thử lại")


# ---------------------------------------------------------------- đăng ký
def register(email: str, password: str, display_name: str, accept_terms: bool) -> dict:
    if not accept_terms:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Bạn cần đồng ý Điều khoản sử dụng")
    problems = password_problems(password, email)
    if problems:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Mật khẩu cần " + ", ".join(problems))

    try:
        res = get_auth_client().auth.sign_up(
            {"email": email, "password": password, "options": {"data": {"display_name": display_name.strip()}}}
        )
    except AuthError as exc:
        raise _signup_error(exc) from exc

    user = res.user
    # Khi bật xác nhận email, Supabase trả user "giả" không có identities nếu email đã tồn tại
    if user is None or getattr(user, "identities", None) == []:
        raise HTTPException(status.HTTP_409_CONFLICT, "Email này đã được đăng ký")

    get_admin_client().table("profiles").update(
        {
            "display_name": display_name.strip(),
            "terms_version": TERMS_VERSION,
            "terms_accepted_at": datetime.now(timezone.utc).isoformat(),
        }
    ).eq("id", user.id).execute()

    if res.session is None:
        return {"message": "Đăng ký thành công, hãy kiểm tra email để xác thực tài khoản", "need_email_confirm": True}
    return {"message": "Đăng ký thành công", "need_email_confirm": False, "session": _session_out(res.session, user)}


# ---------------------------------------------------------------- đăng nhập
def login(email: str, password: str, background=None) -> dict:
    """background: BackgroundTasks của FastAPI. Có thì ghi ngày hoạt động sau khi đã trả kết quả, người dùng khỏi chờ."""
    try:
        res = get_auth_client().auth.sign_in_with_password({"email": email, "password": password})
    except AuthApiError as exc:
        if "not confirmed" in str(exc).lower():
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Email chưa được xác thực, hãy kiểm tra hộp thư") from exc
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, LOGIN_FAILED) from exc
    except AuthError as exc:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, LOGIN_FAILED) from exc
    if res.session is None or res.user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, LOGIN_FAILED)

    profile = _profile(res.user.id)
    if profile.get("is_locked"):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Tài khoản đang bị khóa, vui lòng liên hệ quản trị viên")

    if background is not None:
        background.add_task(touch_last_active, res.user.id)
    else:
        touch_last_active(res.user.id)
    return _session_out(res.session, res.user, profile)


# ---------------------------------------------------------------- phiên
def end_session(token: str) -> None:
    """Thu hồi phiên của token trên Supabase (chỉ thiết bị này, thiết bị khác vẫn đăng nhập).
    Token đã hết hạn hoặc sai thì bỏ qua: backend đã chặn token bằng revoke_token rồi."""
    try:
        get_admin_client().auth.admin.sign_out(token, "local")
    except Exception as exc:  # noqa: BLE001
        logger.info("Không thu hồi được phiên trên Supabase (bỏ qua): %s", exc)


def me(user_id: str, email: str | None) -> dict:
    return _me(user_id, email)


def refresh(refresh_token: str) -> dict:
    try:
        res = get_auth_client().auth.refresh_session(refresh_token)
    except AuthError as exc:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại") from exc
    if res.session is None or res.user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại")
    return _session_out(res.session, res.user)


# ---------------------------------------------------------------- đăng nhập bằng Google
GOOGLE_CALLBACK_PATH = "/dang-nhap/google"


def google_url() -> dict:
    """Đường dẫn mở trang chọn tài khoản Google của Supabase.

    Dùng luồng implicit: Google xong thì Supabase chuyển về trang /dang-nhap/google của frontend,
    kèm access_token và refresh_token sau dấu #. Frontend gửi 2 token đó lên /auth/oauth/complete.
    Trang này phải có trong Supabase > Authentication > URL Configuration > Redirect URLs.
    """
    if not settings.supabase_url:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Backend chưa cấu hình Supabase")
    frontend = settings.cors_origin_list[0] if settings.cors_origin_list else "http://localhost:5173"
    query = urlencode({"provider": "google", "redirect_to": frontend.rstrip("/") + GOOGLE_CALLBACK_PATH})
    return {"url": f"{settings.supabase_url.rstrip('/')}/auth/v1/authorize?{query}"}


def oauth_complete(access_token: str, refresh_token: str, expires_in: int) -> dict:
    """Xác minh token Google trả về, bổ sung hồ sơ lần đầu, trả phiên giống đăng nhập thường."""
    db = get_admin_client()
    try:
        res = db.auth.get_user(access_token)
    except AuthError as exc:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Đăng nhập Google không thành công, vui lòng thử lại") from exc
    user = getattr(res, "user", None)
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Đăng nhập Google không thành công, vui lòng thử lại")

    profile = _profile(user.id)
    if profile.get("is_locked"):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Tài khoản đang bị khóa, vui lòng liên hệ quản trị viên")

    meta = getattr(user, "user_metadata", None) or {}
    update = {"last_active_date": datetime.now(VN_TZ).date().isoformat()}
    if not profile.get("terms_accepted_at"):
        # Nút Google ghi rõ "tiếp tục nghĩa là đồng ý Điều khoản", nên ghi nhận như đăng ký thường
        update["terms_version"] = TERMS_VERSION
        update["terms_accepted_at"] = datetime.now(timezone.utc).isoformat()
    google_name = meta.get("full_name") or meta.get("name")
    local = (user.email or "").split("@")[0]
    if google_name and profile.get("display_name") in (None, "", local):
        update["display_name"] = google_name
    if meta.get("avatar_url") and not profile.get("avatar_url"):
        update["avatar_url"] = meta["avatar_url"]
    db.table("profiles").update(update).eq("id", user.id).execute()

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "expires_in": expires_in,
        # Hồ sơ vừa đọc cộng phần vừa ghi, khỏi đọc lại
        "user": _user_out(user.id, user.email, {**profile, **update}),
    }
