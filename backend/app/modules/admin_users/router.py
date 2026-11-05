"""Quản lý người dùng (UC28) và báo cáo thống kê (UC31).

Quyền: Quản trị hệ thống (sysadmin) và Super Admin. Đổi vai trò chỉ Super Admin.
Quy tắc nghiệp vụ nằm ở service.py.
"""
from typing import Literal

from fastapi import APIRouter, Depends, Query, Response
from pydantic import BaseModel, Field

from app.core.security import CurrentUser, require_roles
from app.modules.admin_users import service

admin = require_roles("sysadmin", "superadmin")
router = APIRouter(prefix="/admin/users", tags=["admin_users"], dependencies=[Depends(admin)])


class LockIn(BaseModel):
    locked: bool
    reason: str | None = Field(None, max_length=300)


class RoleIn(BaseModel):
    role: Literal["learner", "editor", "moderator", "sysadmin", "superadmin"]


@router.get("/stats", summary="Báo cáo thống kê theo kỳ (UC31)")
def stats(days: int = Query(30, ge=7, le=180), fmt: Literal["json", "csv"] = Query("json", alias="format")):
    if fmt == "csv":
        return Response(
            service.stats_csv(days),
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="ekigo-thong-ke-{days}-ngay.csv"'},
        )
    return service.stats(days)


@router.get("", summary="Danh sách người dùng: tìm, lọc theo vai trò và trạng thái (UC28)")
def list_users(
    q: str | None = Query(None, max_length=100),
    role: str | None = None,
    status: Literal["active", "locked", "delete_requested"] | None = None,
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=5, le=100),
):
    return service.list_users(q, role, status, page, size)


@router.get("/{user_id}", summary="Chi tiết người dùng, thống kê học và lịch sử quản trị")
def detail(user_id: str):
    return service.detail(user_id)


@router.put("/{user_id}/lock", summary="Khoá (kèm lý do) hoặc mở khoá tài khoản")
def lock(user_id: str, body: LockIn, user: CurrentUser = Depends(admin)):
    return service.set_lock(user, user_id, body.locked, body.reason)


@router.put("/{user_id}/role", summary="Đổi vai trò (chỉ Super Admin)")
def role(user_id: str, body: RoleIn, user: CurrentUser = Depends(admin)):
    return service.set_role(user, user_id, body.role)
