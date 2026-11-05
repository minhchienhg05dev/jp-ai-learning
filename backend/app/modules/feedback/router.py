"""Báo lỗi (UC15) cho học viên và xử lý phiếu (UC30) cho kiểm duyệt viên. Nghiệp vụ ở service.py."""
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app.core.security import CurrentUser, get_current_user, require_roles
from app.modules.feedback import service

router = APIRouter(tags=["feedback"])
moderator = require_roles("moderator", "sysadmin", "superadmin")

IssueType = Literal["wrong_answer", "typo_furigana", "unclear_explanation", "audio", "ai_wrong", "other"]


class TicketIn(BaseModel):
    entity_type: Literal["lesson", "question", "ai_explanation", "other"] = "other"
    entity_id: UUID | None = None
    issue_type: IssueType
    description: str = Field(min_length=1, max_length=2000)


class HandleIn(BaseModel):
    status: Literal["new", "in_progress", "fixed", "not_an_issue"] | None = None
    response: str | None = Field(default=None, max_length=2000)
    severity: Literal["normal", "critical"] | None = None
    hide_content: bool = False


@router.post("/feedback", status_code=201, summary="Gửi phiếu báo lỗi nội dung (BR23)")
def create(body: TicketIn, user: CurrentUser = Depends(get_current_user)) -> dict:
    return service.create(user, body.entity_type, str(body.entity_id) if body.entity_id else None, body.issue_type, body.description)


@router.get("/feedback/mine", summary="Phiếu báo lỗi của tôi và phản hồi")
def mine(user: CurrentUser = Depends(get_current_user)) -> list[dict]:
    return service.mine(user)


@router.get("/admin/feedback", summary="Hàng phiếu báo lỗi, nghiêm trọng trước (UC30)")
def queue(status: str | None = "open", user: CurrentUser = Depends(moderator)) -> list[dict]:
    return service.queue(status)


@router.put("/admin/feedback/{ticket_id}", summary="Xử lý phiếu: đổi trạng thái, phản hồi, tạm ẩn nội dung")
def handle(ticket_id: UUID, body: HandleIn, user: CurrentUser = Depends(moderator)) -> dict:
    return service.handle(user, str(ticket_id), body.status, body.response, body.severity, body.hide_content)
