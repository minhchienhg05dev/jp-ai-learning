"""Học theo lộ trình: bài học, từ vựng, ngữ pháp, Kanji, mở khóa bài.

Phụ trách: Chiến · Use case: UC07, UC08, UC09, UC10 (đặc tả ở docs/Bao_cao_phan_tich_yeu_cau.docx, Chương 6)
Router chỉ khai báo đường dẫn và gọi service; nghiệp vụ nằm ở service.py, dữ liệu vào/ra ở schemas.py.
"""
from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app.core.security import CurrentUser, get_current_user
from app.modules.learning import notebook, plan, service
from app.modules.learning.schemas import LessonDetail, ProgressIn, ProgressOut, RoadmapOut

router = APIRouter(prefix="/learning", tags=["learning"])


@router.get("/my-roadmap", response_model=RoadmapOut, summary="Lộ trình của tôi (UC07)")
def my_roadmap(user: CurrentUser = Depends(get_current_user)):
    return service.get_my_roadmap(user.id)


@router.get("/roadmaps", summary="Các tuyến (N5 - N1) kèm tiến độ của tôi, để đổi tuyến")
def my_roadmaps(user: CurrentUser = Depends(get_current_user)):
    return service.list_my_roadmaps(user.id)


@router.post("/roadmaps/{code}/start", response_model=RoadmapOut, summary="Bắt đầu hoặc chuyển sang một tuyến")
def start_roadmap(code: str, user: CurrentUser = Depends(get_current_user)):
    return service.start_roadmap(user.id, code.strip().upper())


@router.get("/lessons/{lesson_id}", response_model=LessonDetail, summary="Chi tiết bài học (UC08, UC09, UC10)")
def lesson_detail(lesson_id: UUID, user: CurrentUser = Depends(get_current_user)):
    return service.get_lesson_detail(user.id, str(lesson_id))


@router.post("/lessons/{lesson_id}/progress", response_model=ProgressOut, summary="Đánh dấu học xong một phần")
def mark_progress(lesson_id: UUID, body: ProgressIn, user: CurrentUser = Depends(get_current_user)):
    return service.mark_progress(user.id, str(lesson_id), body.part)


@router.get("/plan", summary="Kế hoạch học cá nhân, tự tối ưu lại mỗi tuần (UC16.2, UC16.3)")
def my_plan(user: CurrentUser = Depends(get_current_user)):
    return plan.get_plan(user.id)


@router.post("/plan/refresh", summary="Tính lại kế hoạch ngay theo tiến độ mới nhất")
def refresh_plan(user: CurrentUser = Depends(get_current_user)):
    return plan.get_plan(user.id, refresh=True)



# ---------------------------------------------------------------- sổ từ, truyện đọc
class WordIn(BaseModel):
    r: str = Field("", max_length=60)
    vi: str = Field("", max_length=200)
    level: str | None = Field(None, max_length=4)
    source: str | None = Field(None, max_length=60)


class DictationIn(BaseModel):
    ja: str = Field(min_length=1, max_length=120)
    kana: str = Field(min_length=1, max_length=200)
    vi: str = Field("", max_length=300)
    story: str | None = Field(None, max_length=60)
    score: int = Field(ge=0, le=100)
    plays: int = Field(0, ge=0, le=100)


class ReaderResultIn(BaseModel):
    score: int = Field(ge=0, le=20)
    total: int = Field(ge=0, le=20)
    minutes: int = Field(0, ge=0, le=120)


@router.get("/notebook", summary="Sổ từ của tôi")
def notebook_list(user: CurrentUser = Depends(get_current_user)):
    return {"items": notebook.words(user.id)}


@router.put("/notebook/{word}", summary="Lưu một từ vào sổ từ")
def notebook_save(word: str, body: WordIn, user: CurrentUser = Depends(get_current_user)):
    return notebook.save_word(user.id, word, body.r, body.vi, body.level, body.source)


@router.delete("/notebook/{word}", summary="Xoá một từ khỏi sổ từ")
def notebook_delete(word: str, user: CurrentUser = Depends(get_current_user)):
    return notebook.remove_word(user.id, word)


@router.get("/readers/progress", summary="Kết quả đọc hiểu của các truyện đã đọc")
def readers_progress(user: CurrentUser = Depends(get_current_user)):
    return notebook.reader_progress(user.id)


@router.put("/readers/{story_id}/progress", summary="Lưu kết quả đọc hiểu một truyện")
def readers_save(story_id: str, body: ReaderResultIn, user: CurrentUser = Depends(get_current_user)):
    return notebook.save_reader(user.id, story_id, body.score, body.total, body.minutes)


@router.post("/dictation", summary="Lưu kết quả nghe chép một câu; câu chưa đúng hết vào lịch ôn")
def dictation_save(body: DictationIn, user: CurrentUser = Depends(get_current_user)):
    return notebook.save_dictation(user.id, body.ja, body.kana, body.vi, body.story, body.score, body.plays)


@router.get("/dictation/stats", summary="Thống kê nghe chép: số câu đã làm, số câu đúng hết, điểm trung bình")
def dictation_stats(user: CurrentUser = Depends(get_current_user)):
    return notebook.dictation_stats(user.id)
