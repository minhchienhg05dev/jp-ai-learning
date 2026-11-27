"""Chặng chữ cái: học Hiragana, Katakana đầu lộ trình N5, tách riêng khỏi bài thường và phần luyện Kana.

Phụ trách: Chiến. Nghiệp vụ ở service.py, dữ liệu vào/ra ở schemas.py.
"""
from uuid import UUID

from fastapi import APIRouter, Depends

from app.core.security import CurrentUser, get_current_user
from app.modules.kana import service
from app.modules.kana.schemas import KanaAnswersIn, KanaCompleteIn, KanaSkipIn, KanaStateIn, KanaStateOut

router = APIRouter(prefix="/kana", tags=["kana"])


@router.get("/lessons/{lesson_id}", response_model=KanaStateOut, summary="Bài chữ cái: thông tin bài và bước đang học")
def get_state(lesson_id: UUID, user: CurrentUser = Depends(get_current_user)):
    return service.get_state(user.id, str(lesson_id))


@router.put("/lessons/{lesson_id}/state", summary="Lưu bước đang học (quay lại hoặc tải lại trang vẫn học tiếp)")
def save_state(lesson_id: UUID, body: KanaStateIn, user: CurrentUser = Depends(get_current_user)):
    return service.save_state(user.id, str(lesson_id), body.state)


@router.post("/lessons/{lesson_id}/complete", summary="Nộp kết quả kiểm tra cuối bài chữ cái, đạt thì mở bài sau")
def complete(lesson_id: UUID, body: KanaCompleteIn, user: CurrentUser = Depends(get_current_user)):
    return service.complete(user.id, str(lesson_id), body.ratio)


@router.post("/answers", summary="Ghi kết quả từng chữ (danh sách Chữ cần ôn, không vào sổ tay lỗi sai)")
def answers(body: KanaAnswersIn, user: CurrentUser = Depends(get_current_user)):
    return service.record_answers(user.id, [i.model_dump() for i in body.items], review=body.review)


@router.get("/review", summary="Chữ cần ôn và số chữ đã thuộc")
def review(user: CurrentUser = Depends(get_current_user)):
    return service.review(user.id)


@router.post("/skip", summary="Test cho người đã biết chữ: đạt thì hoàn thành cả chặng chữ cái")
def skip(body: KanaSkipIn, user: CurrentUser = Depends(get_current_user)):
    return service.skip(user.id, body.correct, body.total)
