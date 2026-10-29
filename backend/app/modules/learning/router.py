"""Học theo lộ trình: bài học, từ vựng, ngữ pháp, Kanji, mở khóa bài.

Phụ trách: Chiến · Use case: UC07, UC08, UC09, UC10 (đặc tả ở docs/Bao_cao_phan_tich_yeu_cau.docx, Chương 6)
Chỉ người phụ trách sửa thư mục này. Cần dữ liệu của module khác thì gọi service của module đó
hoặc nhắn người phụ trách, không sửa file của người khác.

File: router.py (đường dẫn API), schemas.py (dữ liệu vào/ra), service.py (nghiệp vụ, gọi Supabase).
"""
from uuid import UUID

from fastapi import APIRouter, Depends

from app.core.security import CurrentUser, get_current_user
from app.core.supabase import get_admin_client
from app.modules.learning import service
from app.modules.learning.schemas import LessonDetail, LessonProgress, MyRoadmap, ProgressBody

router = APIRouter(prefix="/learning", tags=["learning"])


@router.get("/my-roadmap", response_model=MyRoadmap, summary="Lộ trình của tôi (UC07)")
def my_roadmap(user: CurrentUser = Depends(get_current_user)):
    """Các chặng và bài của lộ trình đang học, kèm trạng thái mở khoá / hoàn thành từng bài."""
    return service.get_my_roadmap(get_admin_client(), user)


@router.get("/lessons/{lesson_id}", response_model=LessonDetail, summary="Chi tiết bài học (UC08, UC09, UC10)")
def lesson_detail(lesson_id: UUID, user: CurrentUser = Depends(get_current_user)):
    """Từ vựng, Kanji, ngữ pháp của bài. Bài còn khoá trả 403."""
    return service.get_lesson_detail(get_admin_client(), user, str(lesson_id))


@router.post("/lessons/{lesson_id}/progress", response_model=LessonProgress, summary="Đánh dấu đã học xong một phần")
def mark_progress(lesson_id: UUID, body: ProgressBody, user: CurrentUser = Depends(get_current_user)):
    """part = vocab | kanji | grammar. Bài kiểm tra cuối bài (module quiz) sẽ đặt practice_done và completed_at."""
    return service.mark_part_done(get_admin_client(), user, str(lesson_id), body.part)
