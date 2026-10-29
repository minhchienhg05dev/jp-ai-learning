"""Đăng ký, đăng nhập, làm mới phiên (UC03, UC04).

- Mật khẩu kiểm tra theo BR01 trước khi gửi sang Supabase Auth.
- Supabase Auth lo băm mật khẩu và cấp token; hồ sơ (profiles) do trigger handle_new_user tự tạo.
- Đăng nhập sai luôn báo một câu chung, không cho biết sai email hay sai mật khẩu.
"""
import re
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status
from supabase_auth.errors import AuthApiError, AuthError

from app.core.supabase import get_admin_client, get_auth_client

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
    p = _profile(user_id)
    return {
        "id": user_id,
        "email": email,
        "display_name": p.get("display_name"),
        "role": p.get("role", "learner"),
        "jlpt_goal": p.get("jlpt_goal"),
        "avatar_url": p.get("avatar_url"),
    }


def _session_out(session, user) -> dict:
    return {
        "access_token": session.access_token,
        "refresh_token": session.refresh_token,
        "expires_in": session.expires_in or 3600,
        "user": _me(user.id, user.email),
    }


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
    except AuthApiError as exc:
        if getattr(exc, "code", None) == "user_already_exists" or "already" in str(exc).lower():
            raise HTTPException(status.HTTP_409_CONFLICT, "Email này đã được đăng ký") from exc
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Không đăng ký được, vui lòng thử lại") from exc
    except AuthError as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Không đăng ký được, vui lòng thử lại") from exc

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
def login(email: str, password: str) -> dict:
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

    get_admin_client().table("profiles").update(
        {"last_active_date": datetime.now(VN_TZ).date().isoformat()}
    ).eq("id", res.user.id).execute()
    return _session_out(res.session, res.user)


# ---------------------------------------------------------------- phiên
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
