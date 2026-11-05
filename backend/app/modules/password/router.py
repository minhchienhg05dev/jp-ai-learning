"""Khôi phục mật khẩu qua email (UC05). Nghiệp vụ ở service.py."""
from fastapi import APIRouter
from pydantic import BaseModel, Field

from app.modules.auth.schemas import EMAIL_PATTERN
from app.modules.password import service

router = APIRouter(prefix="/auth/password", tags=["password"])


class ForgotIn(BaseModel):
    email: str = Field(pattern=EMAIL_PATTERN, max_length=254)


class ResetIn(BaseModel):
    access_token: str = Field(min_length=1, max_length=4096)
    new_password: str = Field(min_length=1, max_length=128)


@router.post("/forgot", summary="Gửi thư có liên kết đặt lại mật khẩu (UC05)")
def forgot(body: ForgotIn) -> dict:
    return service.forgot(body.email)


@router.post("/reset", summary="Đặt mật khẩu mới bằng token trong liên kết, thu hồi mọi phiên (FR-08)")
def reset(body: ResetIn) -> dict:
    return service.reset(body.access_token, body.new_password)
