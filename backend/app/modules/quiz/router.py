"""Bài kiểm tra cuối bài/chặng, chấm điểm, sổ tay lỗi sai.

Phụ trách: Chiến · Use case: UC12 (đặc tả ở docs/Bao_cao_phan_tich_yeu_cau.docx, Chương 6)
"""
from uuid import UUID

from fastapi import APIRouter, Depends

from app.core.security import CurrentUser, get_current_user
from app.modules.quiz import service
from app.modules.quiz.schemas import MistakeOut, QuizResult, QuizStart, SubmitIn

router = APIRouter(prefix="/quiz", tags=["quiz"])


@router.post("/lessons/{lesson_id}/start", response_model=QuizStart, summary="Bắt đầu bài kiểm tra cuối bài (UC12)")
def start(lesson_id: UUID, user: CurrentUser = Depends(get_current_user)):
    return service.start_lesson_quiz(user.id, str(lesson_id))


@router.post("/attempts/{attempt_id}/submit", response_model=QuizResult, summary="Nộp bài và chấm điểm (UC12)")
def submit(attempt_id: UUID, body: SubmitIn, user: CurrentUser = Depends(get_current_user)):
    return service.submit(user.id, str(attempt_id), [a.model_dump() for a in body.answers])


@router.get("/mistakes", response_model=list[MistakeOut], summary="Sổ tay lỗi sai (UC12, BR19)")
def mistakes(user: CurrentUser = Depends(get_current_user)):
    return service.list_mistakes(user.id)
