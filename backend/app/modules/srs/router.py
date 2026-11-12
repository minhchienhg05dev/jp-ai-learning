"""AI Smart Review - ôn tập ngắt quãng (UC22). Nghiệp vụ ở service.py."""
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app.core.security import CurrentUser, get_current_user
from app.modules.srs import practice, service

router = APIRouter(prefix="/srs", tags=["srs"])


class ReviewIn(BaseModel):
    item_type: Literal["vocabulary", "kanji", "grammar", "question", "note", "sentence"]
    item_id: UUID
    session_id: UUID                                   # mỗi phiên ôn một mã, để áp dụng BR19 "2 phiên khác nhau"
    rating: Literal["again", "hard", "good", "easy"] | None = None
    chosen_key: str | None = Field(default=None, max_length=4)


class FinishIn(BaseModel):
    reviewed: int = Field(ge=0, le=1000)


@router.get("/today", summary="Bộ thẻ ôn hôm nay (ưu tiên thẻ sắp quên và lỗi sai)")
def today(lesson_id: UUID | None = None, extra: bool = False, user: CurrentUser = Depends(get_current_user)) -> dict:
    return service.today(user, str(lesson_id) if lesson_id else None, extra)


@router.get("/due", summary="Số mục đến hạn hôm nay (huy hiệu trên menu)")
def due(user: CurrentUser = Depends(get_current_user)) -> dict:
    return service.due_count(user.id)


@router.post("/review", summary="Tự đánh giá một thẻ hoặc trả lời câu trong sổ tay lỗi sai")
def review(body: ReviewIn, user: CurrentUser = Depends(get_current_user)) -> dict:
    return service.review(user, body.item_type, str(body.item_id), str(body.session_id), body.rating, body.chosen_key)


@router.post("/finish", summary="Kết thúc phiên ôn, cập nhật chuỗi ngày học (BR20)")
def finish(body: FinishIn, user: CurrentUser = Depends(get_current_user)) -> dict:
    return service.finish(user, body.reviewed)


@router.get("/stats", summary="Số thẻ theo loại và mức thuộc")
def stats(user: CurrentUser = Depends(get_current_user)) -> dict:
    return service.stats(user.id)


# ---------------------------------------------------------------- bài tập ôn sinh từ điểm yếu (UC22.2)
class PracticeIn(BaseModel):
    size: int = Field(10, ge=4, le=20)


class PracticeResult(BaseModel):
    item_type: Literal["vocabulary", "kanji", "grammar"]
    item_id: str = Field(max_length=64)
    correct: bool


class PracticeResultsIn(BaseModel):
    results: list[PracticeResult] = Field(max_length=40)


@router.post("/practice-set", summary="Sinh bộ bài tập ôn từ điểm yếu: thẻ hay quên, câu sai (UC22.2)")
def practice_set(body: PracticeIn, user: CurrentUser = Depends(get_current_user)) -> dict:
    return practice.build(user, body.size)


@router.post("/practice-set/result", summary="Ghi kết quả: câu sai vào lại lịch ôn hôm nay")
def practice_result(body: PracticeResultsIn, user: CurrentUser = Depends(get_current_user)) -> dict:
    return practice.record(user, [r.model_dump() for r in body.results])
