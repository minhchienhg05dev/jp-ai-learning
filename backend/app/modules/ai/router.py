"""Tính năng AI cho học viên: giải thích lỗi sai, placement, Kaiwa, phát âm, Kanji viết tay, gợi nhớ, lọc an toàn.

Phụ trách: Chiến · Use case: UC16, UC17, UC18, UC19, UC20, UC21, UCA (đặc tả ở docs/Bao_cao_phan_tich_yeu_cau.docx, Chương 6)
Đợt 1: UC19 AI giải thích lỗi sai. Các tính năng còn lại làm ở Đợt 2.
"""
from uuid import UUID

from fastapi import APIRouter, Depends

from app.core.security import CurrentUser, get_current_user
from app.modules.ai import service
from app.modules.ai.schemas import ExplainIn, ExplainOut, RatingIn

router = APIRouter(prefix="/ai", tags=["ai"])


@router.post("/explain", response_model=ExplainOut, summary="AI giải thích lỗi sai (UC19)")
def explain(body: ExplainIn, user: CurrentUser = Depends(get_current_user)):
    return service.explain(user.id, body.question_id, body.chosen_key)


@router.post("/logs/{log_id}/rating", status_code=204, summary="Đánh giá lời giải thích AI: hữu ích / sai")
def rate(log_id: UUID, body: RatingIn, user: CurrentUser = Depends(get_current_user)):
    service.rate(user.id, str(log_id), body.rating)
