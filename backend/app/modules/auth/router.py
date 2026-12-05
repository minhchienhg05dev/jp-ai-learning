"""Đăng ký, đăng nhập, phân quyền.

Phụ trách: Chiến · Use case: UC03, UC04 (đặc tả ở docs/Bao_cao_phan_tich_yeu_cau.docx, Chương 6)
Phân quyền dùng chung nằm ở app/core/security.py (get_current_user, require_admin, require_roles).
Đăng nhập Google: GET /auth/google/url -> Google -> trang /dang-nhap/google -> POST /auth/oauth/complete.
Đợt 2: OTP email (BR02), khóa tạm khi sai 5 lần (BR03), 2FA cho Admin (BR04).
"""
from fastapi import APIRouter, BackgroundTasks, Depends, Header, Response

from app.core.security import CurrentUser, bearer_token, get_current_user, revoke_token
from app.modules.auth import service
from app.modules.auth.schemas import (
    LoginIn,
    MeOut,
    OAuthCompleteIn,
    OAuthUrlOut,
    RefreshIn,
    RegisterIn,
    RegisterOut,
    SessionOut,
)

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=RegisterOut, status_code=201, summary="Đăng ký tài khoản (UC03)")
def register(body: RegisterIn):
    return service.register(body.email, body.password, body.display_name, body.accept_terms)


@router.post("/login", response_model=SessionOut, summary="Đăng nhập (UC04)")
def login(body: LoginIn, background: BackgroundTasks):
    return service.login(body.email, body.password, background)


@router.get("/google/url", response_model=OAuthUrlOut, summary="Lấy đường dẫn đăng nhập bằng Google")
def google_url():
    return service.google_url()


@router.post("/oauth/complete", response_model=SessionOut, summary="Hoàn tất đăng nhập Google")
def oauth_complete(body: OAuthCompleteIn):
    return service.oauth_complete(body.access_token, body.refresh_token, body.expires_in)


@router.get("/me", response_model=MeOut, summary="Thông tin người đang đăng nhập")
def me(user: CurrentUser = Depends(get_current_user)):
    return service.me(user.id, user.email)


@router.post("/refresh", response_model=SessionOut, summary="Làm mới phiên đăng nhập")
def refresh(body: RefreshIn):
    return service.refresh(body.refresh_token)


@router.post("/logout", status_code=204, summary="Đăng xuất")
def logout(background: BackgroundTasks, authorization: str | None = Header(default=None)) -> Response:
    # Chặn token ngay ở backend, rồi báo Supabase thu hồi phiên sau khi đã trả kết quả (người dùng khỏi chờ).
    token = bearer_token(authorization)
    revoke_token(token)
    if token:
        background.add_task(service.end_session, token)
    return Response(status_code=204)
