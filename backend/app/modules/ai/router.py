"""Tính năng AI cho học viên: giải thích lỗi sai, placement, Kaiwa, phát âm, Kanji viết tay, gợi nhớ, lọc an toàn.

Phụ trách: Chiến · Use case: UC16, UC17, UC18, UC19, UC20, UC21, UCA (đặc tả ở docs/Bao_cao_phan_tich_yeu_cau.docx, Chương 6)
Đã có: UC19 giải thích lỗi sai, UC16 test đầu vào (module guest_test), UC17 Kaiwa, UC18 luyện phát âm.
"""
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app.core.security import CurrentUser, get_current_user
from app.modules.ai import kaiwa, pronunciation, service
from app.modules.ai.schemas import ExplainIn, ExplainOut, RatingIn

router = APIRouter(prefix="/ai", tags=["ai"])


@router.post("/explain", response_model=ExplainOut, summary="AI giải thích lỗi sai (UC19)")
def explain(body: ExplainIn, user: CurrentUser = Depends(get_current_user)):
    return service.explain(user.id, body.question_id, body.chosen_key)


@router.post("/logs/{log_id}/rating", status_code=204, summary="Đánh giá lời giải thích AI: hữu ích / sai")
def rate(log_id: UUID, body: RatingIn, user: CurrentUser = Depends(get_current_user)):
    service.rate(user.id, str(log_id), body.rating)


# ---------------------------------------------------------------- AI Kaiwa (UC17)
class KaiwaMsg(BaseModel):
    role: Literal["ai", "user"]
    text: str = Field(max_length=400)


class KaiwaStartIn(BaseModel):
    scenario: str = Field(max_length=40)


class KaiwaTurnIn(BaseModel):
    scenario: str = Field(max_length=40)
    history: list[KaiwaMsg] = Field(default_factory=list, max_length=60)
    text: str = Field(min_length=1, max_length=300)


class KaiwaSummaryIn(BaseModel):
    scenario: str = Field(max_length=40)
    history: list[KaiwaMsg] = Field(max_length=60)
    used_suggestions: int = Field(default=0, ge=0, le=60)


@router.get("/kaiwa/scenarios", summary="Tình huống hội thoại và số phiên còn lại hôm nay")
def kaiwa_scenarios(user: CurrentUser = Depends(get_current_user)) -> dict:
    return kaiwa.scenarios(user.id)


@router.post("/kaiwa/start", summary="Bắt đầu phiên Kaiwa (tối đa 3 phiên/ngày, BR17)")
def kaiwa_start(body: KaiwaStartIn, user: CurrentUser = Depends(get_current_user)) -> dict:
    return kaiwa.start(user.id, body.scenario)


@router.post("/kaiwa/turn", summary="Một lượt hội thoại: câu đáp, nhận xét, gợi ý (tối đa 20 lượt/phiên)")
def kaiwa_turn(body: KaiwaTurnIn, user: CurrentUser = Depends(get_current_user)) -> dict:
    return kaiwa.turn(user.id, body.scenario, [m.model_dump() for m in body.history], body.text)


@router.post("/kaiwa/summary", summary="Tổng kết phiên theo 5 tiêu chí")
def kaiwa_summary(body: KaiwaSummaryIn, user: CurrentUser = Depends(get_current_user)) -> dict:
    return kaiwa.summary(user.id, body.scenario, [m.model_dump() for m in body.history], body.used_suggestions)


# ---------------------------------------------------------------- Luyện phát âm (UC18)
class PronunciationIn(BaseModel):
    item_id: str = Field(max_length=40)
    alternatives: list[str] = Field(min_length=1, max_length=5)


@router.get("/pronunciation/items", summary="Từ và câu luyện phát âm, kèm mora và cao độ mẫu")
def pronunciation_items(user: CurrentUser = Depends(get_current_user)) -> dict:
    return pronunciation.items()


@router.post("/pronunciation/score", summary="Chấm phát âm theo mora từ chữ trình duyệt nghe được (không gửi âm thanh)")
def pronunciation_score(body: PronunciationIn, user: CurrentUser = Depends(get_current_user)) -> dict:
    return pronunciation.score(user.id, body.item_id, body.alternatives)
