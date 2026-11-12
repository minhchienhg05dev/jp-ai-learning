"""Giám sát và cấu hình AI (UC29).

Xem: mọi tài khoản quản trị hệ thống. Đổi cấu hình (bật / tắt, hạn mức): sysadmin, superadmin.
"""

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field

from app.core.security import CurrentUser, require_roles
from app.modules.admin_ai import service

admin = require_roles("sysadmin", "superadmin")
router = APIRouter(prefix="/admin/ai", tags=["admin_ai"], dependencies=[Depends(admin)])


class ConfigIn(BaseModel):
    enabled: bool
    daily_limit: int = Field(ge=0, le=1000)
    note: str | None = Field(None, max_length=300)


@router.get("/overview", summary="Số lượt, tỉ lệ lỗi, độ trễ, chi phí, cảnh báo và cấu hình đang áp dụng")
def overview(days: int = Query(7, ge=1, le=90)):
    return service.overview(days)


@router.post("/test", summary="Gọi thử AI để kiểm tra khoá và tên mô hình (không tính vào thống kê)")
def test_connection():
    return service.test_connection()


@router.put("/configs/{feature}", summary="Lưu cấu hình mới cho một tính năng (tạo phiên bản mới)")
def save_config(feature: str, body: ConfigIn, user: CurrentUser = Depends(admin)):
    return service.save_config(user, feature, body.enabled, body.daily_limit, body.note)
