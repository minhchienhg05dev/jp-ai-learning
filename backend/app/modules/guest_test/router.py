"""Test năng lực cho khách (UC02) và test đầu vào thích ứng của học viên (UC16). Nghiệp vụ ở service.py."""
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field

from app.core.security import CurrentUser, get_current_user
from app.modules.guest_test import service

router = APIRouter(tags=["guest_test"])


class StartIn(BaseModel):
    device_id: str | None = Field(default=None, min_length=8, max_length=64)


class AnswerIn(BaseModel):
    question_id: UUID
    chosen_key: str | None = Field(default=None, max_length=4)
    device_id: str | None = Field(default=None, max_length=64)


# ---------------------------------------------------------------- khách (UC02)
@router.post("/guest-test/start", summary="Bắt đầu test 20 câu, 15 phút (tối đa 3 lượt/thiết bị/24 giờ)")
def guest_start(body: StartIn) -> dict:
    return service.start("guest", None, body.device_id)


@router.get("/guest-test/{attempt_id}", summary="Trạng thái lượt test của khách")
def guest_get(attempt_id: UUID, device_id: str = Query(min_length=8, max_length=64)) -> dict:
    return service.get(str(attempt_id), None, device_id)


@router.post("/guest-test/{attempt_id}/answer", summary="Trả lời câu hiện tại, nhận câu tiếp theo")
def guest_answer(attempt_id: UUID, body: AnswerIn) -> dict:
    return service.answer(str(attempt_id), None, body.device_id, str(body.question_id), body.chosen_key)


# ---------------------------------------------------------------- học viên (UC16)
@router.post("/placement/start", summary="Bắt đầu (hoặc tiếp tục) test đầu vào thích ứng 20 - 30 câu")
def placement_start(user: CurrentUser = Depends(get_current_user)) -> dict:
    return service.start("placement", user, None)


@router.get("/placement/{attempt_id}", summary="Trạng thái test đầu vào")
def placement_get(attempt_id: UUID, user: CurrentUser = Depends(get_current_user)) -> dict:
    return service.get(str(attempt_id), user, None)


@router.post("/placement/{attempt_id}/answer", summary="Trả lời câu hiện tại")
def placement_answer(attempt_id: UUID, body: AnswerIn, user: CurrentUser = Depends(get_current_user)) -> dict:
    return service.answer(str(attempt_id), user, None, str(body.question_id), body.chosen_key)


@router.post("/placement/{attempt_id}/apply", summary="Đồng ý đề xuất: mở khoá các ga đã vững (FR-24)")
def placement_apply(attempt_id: UUID, user: CurrentUser = Depends(get_current_user)) -> dict:
    return service.apply(str(attempt_id), user)
