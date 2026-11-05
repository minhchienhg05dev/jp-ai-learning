"""Khôi phục mật khẩu qua email (UC05, FR-08).

Luồng: học viên nhập email -> Supabase gửi thư có liên kết dùng một lần (hạn đặt ở Supabase > Authentication >
Email, nên để 15 phút) -> liên kết mở trang /dat-lai-mat-khau của frontend kèm access_token loại "recovery" sau
dấu # -> frontend gửi token và mật khẩu mới lên /auth/password/reset -> đổi mật khẩu, thu hồi mọi phiên cũ.
"""
import threading
import time

from fastapi import HTTPException, status
from supabase_auth.errors import AuthError

from app.core.config import settings
from app.core.security import forget_user
from app.core.supabase import get_admin_client, get_auth_client
from app.modules.auth.service import password_problems

RESET_PATH = "/dat-lai-mat-khau"
SENT_MESSAGE = "Nếu email đã đăng ký, bạn sẽ nhận được thư có liên kết đặt lại mật khẩu trong vài phút. Liên kết dùng được một lần."

# Chặn gửi thư liên tục cho cùng một email: tối đa 3 lần mỗi 15 phút
_WINDOW, _MAX = 15 * 60, 3
_sent: dict[str, list[float]] = {}
_lock = threading.Lock()


def _allow(email: str) -> bool:
    now = time.monotonic()
    with _lock:
        recent = [t for t in _sent.get(email, []) if now - t < _WINDOW]
        if len(recent) >= _MAX:
            _sent[email] = recent
            return False
        _sent[email] = recent + [now]
        return True


def forgot(email: str) -> dict:
    email = email.strip().lower()
    if not _allow(email):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Bạn đã yêu cầu nhiều lần, vui lòng thử lại sau 15 phút")
    frontend = settings.cors_origin_list[0] if settings.cors_origin_list else "http://localhost:5173"
    try:
        get_auth_client().auth.reset_password_for_email(email, {"redirect_to": frontend.rstrip("/") + RESET_PATH})
    except AuthError:
        # Không báo email có tồn tại hay không (tránh dò tài khoản)
        pass
    return {"message": SENT_MESSAGE}


def reset(access_token: str, new_password: str) -> dict:
    db = get_admin_client()
    try:
        user = getattr(db.auth.get_user(access_token), "user", None)
    except AuthError as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Liên kết đặt lại đã hết hạn hoặc đã được dùng, hãy yêu cầu liên kết mới") from exc
    if user is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Liên kết đặt lại đã hết hạn hoặc đã được dùng, hãy yêu cầu liên kết mới")

    problems = password_problems(new_password, user.email or "")
    if problems:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Mật khẩu mới cần " + ", ".join(problems))

    db.auth.admin.update_user_by_id(user.id, {"password": new_password})
    # FR-08: thu hồi mọi phiên sau khi đổi
    try:
        db.auth.admin.sign_out(access_token, "global")
    except AuthError:
        pass
    forget_user(user.id)
    return {"message": "Đã đặt lại mật khẩu. Hãy đăng nhập bằng mật khẩu mới."}
