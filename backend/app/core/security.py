"""Xác thực token và phân quyền theo vai trò (BR25 trong báo cáo).

Phụ trách: Long (nhóm trưởng).

Cách dùng trong router:
    from app.core.security import CurrentUser, get_current_user, require_admin, require_roles

    @router.get("/me")
    def me(user: CurrentUser = Depends(get_current_user)): ...

    @router.post("/publish", dependencies=[Depends(require_roles("moderator", "superadmin"))])
    def publish(...): ...
"""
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


def get_current_user(authorization: str | None = Header(default=None)) -> CurrentUser:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise _unauthorized("Thiếu token đăng nhập")
    token = authorization.split(" ", 1)[1].strip()

    client = get_admin_client()
    try:
        res = client.auth.get_user(token)
    except Exception as exc:  # token hết hạn, sai chữ ký...
        raise _unauthorized("Token không hợp lệ hoặc đã hết hạn") from exc
    user = getattr(res, "user", None)
    if user is None:
        raise _unauthorized("Token không hợp lệ hoặc đã hết hạn")

    prof = client.table("profiles").select("role").eq("id", user.id).maybe_single().execute()
    role = (prof.data or {}).get("role", LEARNER) if prof is not None else LEARNER
    return CurrentUser(id=user.id, email=user.email, role=role)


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
