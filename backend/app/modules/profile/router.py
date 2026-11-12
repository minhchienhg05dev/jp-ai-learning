"""Hồ sơ, mục tiêu học, nhắc học, đổi mật khẩu, xuất/xóa dữ liệu cá nhân (UC06). Nghiệp vụ ở service.py."""
from datetime import date, time
from typing import Literal

from fastapi import APIRouter, Depends, Query, Response
from pydantic import BaseModel, Field

from app.core.security import CurrentUser, get_current_user
from app.modules.profile import service

router = APIRouter(prefix="/profile", tags=["profile"])


class ProfileIn(BaseModel):
    display_name: str | None = Field(default=None, max_length=60)
    jlpt_goal: Literal["N5", "N4", "N3", "N2", "N1"] | None = None
    exam_date: date | None = None
    daily_minutes: int | None = Field(default=None, ge=10, le=240)
    reminder_time: time | None = None
    reminder_channel: Literal["email", "browser"] | None = None
    voice_consent: bool | None = None


class ToursIn(BaseModel):
    seen: list[str] = Field(default_factory=list, max_length=50)
    reset: bool = False  # "Hiện lại hướng dẫn ở mọi trang"


class PasswordIn(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=1, max_length=128)


@router.get("/me", summary="Hồ sơ và mục tiêu học")
def me(user: CurrentUser = Depends(get_current_user)) -> dict:
    return service.get(user)


@router.put("/me", summary="Cập nhật hồ sơ, mục tiêu, nhắc học (FR-09)")
def update(body: ProfileIn, user: CurrentUser = Depends(get_current_user)) -> dict:
    return service.update(user, body.model_dump(exclude_unset=True))


@router.get("/tours", summary="Các hướng dẫn sử dụng đã xem (để không hiện lại trên máy khác)")
def tours(user: CurrentUser = Depends(get_current_user)) -> dict:
    return service.tours_seen(user.id)


@router.put("/tours", summary="Đánh dấu đã xem hướng dẫn sử dụng")
def save_tours(body: ToursIn, user: CurrentUser = Depends(get_current_user)) -> dict:
    return service.mark_tours(user.id, body.seen, body.reset)


@router.post("/password", summary="Đổi mật khẩu (cần mật khẩu hiện tại)")
def change_password(body: PasswordIn, user: CurrentUser = Depends(get_current_user)) -> dict:
    return service.change_password(user, body.current_password, body.new_password)


@router.get("/export", summary="Xuất dữ liệu cá nhân dạng JSON hoặc CSV (FR-10)")
def export(fmt: Literal["json", "csv"] = Query("json", alias="format"), user: CurrentUser = Depends(get_current_user)):
    if fmt == "csv":
        return Response(
            service.export_zip(user),
            media_type="application/zip",
            headers={"Content-Disposition": 'attachment; filename="ekigo-du-lieu-ca-nhan.zip"'},
        )
    return service.export_json(user)


@router.post("/delete-request", summary="Yêu cầu xóa tài khoản, chờ 30 ngày (BR21)")
def request_delete(user: CurrentUser = Depends(get_current_user)) -> dict:
    return service.request_delete(user)


@router.delete("/delete-request", summary="Hủy yêu cầu xóa tài khoản")
def cancel_delete(user: CurrentUser = Depends(get_current_user)) -> dict:
    return service.cancel_delete(user)
