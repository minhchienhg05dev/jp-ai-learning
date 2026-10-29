"""Đăng ký, đăng nhập, phân quyền.

Phụ trách: Chiến · Use case: UC03, UC04 (đặc tả ở docs/Bao_cao_phan_tich_yeu_cau.docx, Chương 6)
Phân quyền dùng chung nằm ở app/core/security.py (get_current_user, require_admin, require_roles).
Đợt 2: OTP email (BR02), khóa tạm khi sai 5 lần (BR03), đăng nhập Google, 2FA cho Admin (BR04).
"""
from fastapi import APIRouter, Depends, Response

from app.core.security import CurrentUser, get_current_user
from app.modules.auth import service
from app.modules.auth.schemas import LoginIn, MeOut, RefreshIn, RegisterIn, RegisterOut, SessionOut

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=RegisterOut, status_code=201, summary="Đăng ký tài khoản (UC03)")
def register(body: RegisterIn):
    return service.register(body.email, body.password, body.display_name, body.accept_terms)


@router.post("/login", response_model=SessionOut, summary="Đăng nhập (UC04)")
def login(body: LoginIn):
    return service.login(body.email, body.password)


@router.get("/me", response_model=MeOut, summary="Thông tin người đang đăng nhập")
def me(user: CurrentUser = Depends(get_current_user)):
    return service.me(user.id, user.email)


@router.post("/refresh", response_model=SessionOut, summary="Làm mới phiên đăng nhập")
def refresh(body: RefreshIn):
    return service.refresh(body.refresh_token)


@router.post("/logout", status_code=204, summary="Đăng xuất")
def logout() -> Response:
    # Token nằm ở trình duyệt; frontend tự xoá. Thu hồi phiên phía server để Đợt 2.
    return Response(status_code=204)
