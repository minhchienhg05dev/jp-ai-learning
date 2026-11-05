"""Thi thử JLPT (UC13) và luyện Nghe - Đọc hiểu (UC11). Nghiệp vụ ở service.py."""
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field

from app.core.security import CurrentUser, get_current_user
from app.modules.exam import service

router = APIRouter(prefix="/exam", tags=["exam"])


class AnswerIn(BaseModel):
    question_id: UUID
    chosen_key: str | None = Field(default=None, max_length=4)
    flagged: bool | None = None


class LRAnswer(BaseModel):
    id: UUID
    chosen_text: str | None = Field(default=None, max_length=500)


class LRCheckIn(BaseModel):
    answers: list[LRAnswer] = Field(max_length=50)


@router.get("/mock", summary="Danh sách đề thi thử và lịch sử của tôi")
def list_exams(user: CurrentUser = Depends(get_current_user)) -> list[dict]:
    return service.list_exams(user)


@router.post("/mock/{exam_id}/start", summary="Bắt đầu (hoặc làm tiếp) bài thi thử; bốc câu theo ma trận (BR24)")
def start(exam_id: UUID, user: CurrentUser = Depends(get_current_user)) -> dict:
    return service.start(user, str(exam_id))


@router.get("/attempts/{attempt_id}", summary="Bài thi: câu hỏi, đáp án đã lưu, giờ máy chủ; hết giờ thì tự nộp")
def get_attempt(attempt_id: UUID, user: CurrentUser = Depends(get_current_user)) -> dict:
    return service.get(user, str(attempt_id))


@router.put("/attempts/{attempt_id}/answer", summary="Lưu đáp án mỗi lần chọn (FR-19)")
def save_answer(attempt_id: UUID, body: AnswerIn, user: CurrentUser = Depends(get_current_user)) -> dict:
    return service.save_answer(user, str(attempt_id), str(body.question_id), body.chosen_key, body.flagged)


@router.post("/attempts/{attempt_id}/submit", summary="Nộp bài, chấm theo thang 180, điểm đỗ và điểm sàn")
def submit(attempt_id: UUID, user: CurrentUser = Depends(get_current_user)) -> dict:
    return service.submit(user, str(attempt_id))


@router.get("/listening-reading", summary="Bài luyện Nghe hoặc Đọc từ câu ví dụ của các bài đã mở (UC11)")
def listening_reading(
    mode: Literal["listening", "reading"] = "listening",
    count: int = Query(10, ge=4, le=30),
    user: CurrentUser = Depends(get_current_user),
) -> dict:
    return service.listening_reading(user, mode, count)


@router.post("/listening-reading/check", summary="Chấm bài luyện Nghe - Đọc, trả script và bản dịch")
def check(body: LRCheckIn, user: CurrentUser = Depends(get_current_user)) -> dict:
    return service.check_listening_reading([a.model_dump(mode="json") for a in body.answers])
