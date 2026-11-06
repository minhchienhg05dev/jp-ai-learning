"""Tính năng AI cho học viên: giải thích lỗi sai, placement, Kaiwa, phát âm, Kanji viết tay, gợi nhớ, lọc an toàn.

Phụ trách: Chiến · Use case: UC16, UC17, UC18, UC19, UC20, UC21, UCA (đặc tả ở docs/Bao_cao_phan_tich_yeu_cau.docx, Chương 6)
Đã có: UC19 giải thích lỗi sai, phân tích câu, so sánh mẫu dễ nhầm; UC16 test đầu vào (module guest_test);
UC17 Kaiwa; UC18 luyện phát âm; UC20 tra Kanji bằng ảnh (nét vẽ chạy ở trình duyệt); UC21 câu chuyện gợi nhớ Kanji.
"""
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app.core.security import CurrentUser, get_current_user
from app.modules.ai import grammar_ai, kaiwa, kanji_ai, pronunciation, service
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


# ---------------------------------------------------------------- Kanji: gợi nhớ (UC21), tra bằng ảnh (UC20.2)
class KanjiPart(BaseModel):
    c: str = Field(max_length=4)
    name: str | None = Field(None, max_length=40)


class MnemonicIn(BaseModel):
    kanji: str = Field(min_length=1, max_length=1)
    han_viet: str | None = Field(None, max_length=40)
    meaning: str | None = Field(None, max_length=200)
    parts: list[KanjiPart] = Field(default_factory=list, max_length=8)
    use_ai: bool = True


class MnemonicSaveIn(BaseModel):
    story: str = Field(min_length=3, max_length=600)


class PhotoIn(BaseModel):
    image: str = Field(max_length=3_600_000, description="data:image/jpeg;base64,...")


@router.post("/kanji/mnemonic", summary="Câu chuyện gợi nhớ Kanji: AI hoặc gợi ý ghép từ bộ phận (UC21)")
def kanji_mnemonic(body: MnemonicIn, user: CurrentUser = Depends(get_current_user)):
    return kanji_ai.mnemonic(user.id, body.kanji, body.han_viet, body.meaning, [p.model_dump() for p in body.parts], body.use_ai)


@router.get("/kanji/mnemonics", summary="Các câu chuyện gợi nhớ người học đã lưu")
def kanji_mnemonics(user: CurrentUser = Depends(get_current_user)):
    return {"items": kanji_ai.saved_list(user.id)}


@router.put("/kanji/mnemonics/{kanji}", summary="Lưu câu chuyện gợi nhớ của riêng mình")
def kanji_mnemonic_save(kanji: str, body: MnemonicSaveIn, user: CurrentUser = Depends(get_current_user)):
    return kanji_ai.save(user.id, kanji, body.story)


@router.delete("/kanji/mnemonics/{kanji}", summary="Xoá câu chuyện đã lưu")
def kanji_mnemonic_delete(kanji: str, user: CurrentUser = Depends(get_current_user)):
    return kanji_ai.remove(user.id, kanji)


@router.post("/kanji/photo", summary="Tra Kanji bằng ảnh chụp (AI đọc ảnh, UC20.2)")
def kanji_photo(body: PhotoIn, user: CurrentUser = Depends(get_current_user)):
    return kanji_ai.read_photo(user.id, body.image)


# ---------------------------------------------------------------- Ngữ pháp nâng cao (UC19.1, UC19.2)
class AnalyzeIn(BaseModel):
    sentence: str = Field(min_length=1, max_length=200)


class CompareIn(BaseModel):
    a: str | None = Field(None, max_length=30)
    b: str | None = Field(None, max_length=30)
    key: str | None = Field(None, max_length=40)
    ask_ai: bool = False


@router.post("/grammar/analyze", summary="Phân tích câu phức: cụm, vai trò, mẫu ngữ pháp, bản dịch (UC19.1)")
def grammar_analyze(body: AnalyzeIn, user: CurrentUser = Depends(get_current_user)):
    return grammar_ai.analyze(user.id, body.sentence)


@router.get("/grammar/pairs", summary="Các cặp mẫu ngữ pháp hay nhầm đã soạn sẵn")
def grammar_pairs(user: CurrentUser = Depends(get_current_user)):
    return grammar_ai.pairs()


@router.post("/grammar/compare", summary="So sánh hai mẫu ngữ pháp dễ nhầm (UC19.2)")
def grammar_compare(body: CompareIn, user: CurrentUser = Depends(get_current_user)):
    return grammar_ai.compare(user.id, body.a or "", body.b or "", body.key, body.ask_ai)
