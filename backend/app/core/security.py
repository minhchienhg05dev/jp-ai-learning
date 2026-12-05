"""Xác thực token và phân quyền theo vai trò (BR25 trong báo cáo).

Phụ trách: Chiến.

Cách dùng trong router:
    from app.core.security import CurrentUser, get_current_user, require_admin, require_roles

    @router.get("/me")
    def me(user: CurrentUser = Depends(get_current_user)): ...

    @router.post("/publish", dependencies=[Depends(require_roles("moderator", "superadmin"))])
    def publish(...): ...
"""
import base64
import json
import threading
import time
from dataclasses import dataclass

from fastapi import Depends, Header, HTTPException, status

from app.core.supabase import get_admin_client

# Vai trò lưu ở cột profiles.role (xem backend/db/schema.sql)
LEARNER = "learner"
EDITOR = "editor"          # Biên tập viên
MODERATOR = "moderator"    # Kiểm duyệt viên
SYSADMIN = "sysadmin"      # Quản trị hệ thống
SUPERADMIN = "superadmin"
ADMIN_ROLES = {EDITOR, MODERATOR, SYSADMIN, SUPERADMIN}


@dataclass
class CurrentUser:
    id: str
    email: str | None
    role: str

    @property
    def is_admin(self) -> bool:
        return self.role in ADMIN_ROLES


def _unauthorized(msg: str) -> HTTPException:
    return HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=msg)


# Kiểm tra token với Supabase tốn 2 lượt đi mạng. Token đã kiểm tra thì nhớ trong CACHE_SECONDS giây
# để các request sau (chuyển trang, bấm nút) không phải hỏi lại. Đổi vai trò có hiệu lực sau tối đa chừng ấy giây.
CACHE_SECONDS = 60
_CACHE_MAX = 2000
_cache: dict[str, tuple[float, CurrentUser]] = {}
_cache_lock = threading.Lock()


def _cached(token: str) -> CurrentUser | None:
    with _cache_lock:
        hit = _cache.get(token)
        if hit and hit[0] > time.monotonic():
            return hit[1]
        _cache.pop(token, None)
    return None


def _remember(token: str, user: CurrentUser) -> None:
    with _cache_lock:
        if len(_cache) >= _CACHE_MAX:
            now = time.monotonic()
            for k in [k for k, (exp, _) in _cache.items() if exp <= now] or list(_cache)[: _CACHE_MAX // 2]:
                _cache.pop(k, None)
        _cache[token] = (time.monotonic() + CACHE_SECONDS, user)


def forget_token(token: str | None) -> None:
    """Bỏ token khỏi bộ nhớ tạm (lần sau sẽ hỏi lại Supabase)."""
    if token:
        with _cache_lock:
            _cache.pop(token, None)


# Token đã đăng xuất: từ chối ngay tới khi token tự hết hạn. Supabase cũng được báo thu hồi phiên,
# nhưng access token là JWT nên vẫn có thể được chấp nhận ở nơi khác tới lúc hết hạn; danh sách này chặn ở backend.
_revoked: dict[str, float] = {}


def _seconds_left(token: str) -> float:
    """Số giây còn lại của JWT theo trường exp (không kiểm chữ ký, chỉ để biết giữ trong danh sách bao lâu)."""
    try:
        payload = token.split(".")[1]
        exp = json.loads(base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4)))["exp"]
        return max(0.0, float(exp) - time.time())
    except Exception:
        return 3600.0  # không đọc được thì giữ bằng thời hạn mặc định của Supabase


def revoke_token(token: str | None) -> None:
    """Gọi khi đăng xuất: token này bị từ chối từ giờ cho tới khi hết hạn."""
    if not token:
        return
    now = time.monotonic()
    with _cache_lock:
        _cache.pop(token, None)
        for k in [k for k, until in _revoked.items() if until <= now]:
            _revoked.pop(k, None)
        _revoked[token] = now + _seconds_left(token)


def _is_revoked(token: str) -> bool:
    with _cache_lock:
        until = _revoked.get(token)
        return until is not None and until > time.monotonic()


def forget_user(user_id: str) -> None:
    """Quên mọi token đã nhớ của một người (đổi mật khẩu, bị khóa, đổi vai trò)."""
    with _cache_lock:
        for k in [k for k, (_, u) in _cache.items() if u.id == user_id]:
            _cache.pop(k, None)


def bearer_token(authorization: str | None) -> str | None:
    if not authorization or not authorization.lower().startswith("bearer "):
        return None
    return authorization.split(" ", 1)[1].strip() or None


def get_current_user(authorization: str | None = Header(default=None)) -> CurrentUser:
    token = bearer_token(authorization)
    if not token:
        raise _unauthorized("Thiếu token đăng nhập")
    if _is_revoked(token):
        raise _unauthorized("Phiên đăng nhập đã kết thúc, vui lòng đăng nhập lại")
    if (hit := _cached(token)) is not None:
        return hit

    client = get_admin_client()
    try:
        res = client.auth.get_user(token)
    except Exception as exc:  # token hết hạn, sai chữ ký...
        raise _unauthorized("Token không hợp lệ hoặc đã hết hạn") from exc
    user = getattr(res, "user", None)
    if user is None:
        raise _unauthorized("Token không hợp lệ hoặc đã hết hạn")

    prof = client.table("profiles").select("role, is_locked").eq("id", user.id).maybe_single().execute()
    data = (prof.data or {}) if prof is not None else {}
    if data.get("is_locked"):  # bị khoá (UC28): chặn ngay cả khi token còn hạn
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Tài khoản đã bị khoá. Liên hệ quản trị viên để biết thêm.")
    role = data.get("role", LEARNER)
    current = CurrentUser(id=user.id, email=user.email, role=role)
    _remember(token, current)
    return current


def require_roles(*roles: str):
    allowed = set(roles)

    def checker(user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
        if user.role not in allowed:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Bạn không có quyền dùng chức năng này")
        return user

    return checker


def require_admin(user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
    if not user.is_admin:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Chỉ Admin được dùng chức năng này")
    return user
