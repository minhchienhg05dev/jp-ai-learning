"""Khóa học và lộ trình công khai, học thử bài mẫu.

Phụ trách: Long · Use case: UC01 (đặc tả ở docs/Bao_cao_phan_tich_yeu_cau.docx, Chương 6)
Trang công khai: không cần đăng nhập, chỉ trả nội dung đã xuất bản (BR14), không trả câu hỏi.
"""
from uuid import UUID

from fastapi import APIRouter

from app.modules.catalog import service
from app.modules.catalog.schemas import RoadmapCard, RoadmapPublic, SampleLesson

router = APIRouter(prefix="/catalog", tags=["catalog"])


@router.get("/roadmaps", response_model=list[RoadmapCard], summary="Danh sách lộ trình đã xuất bản (UC01)")
def roadmaps():
    return service.list_roadmaps()


@router.get("/roadmaps/{code}", response_model=RoadmapPublic, summary="Chi tiết lộ trình công khai (UC01)")
def roadmap(code: str):
    return service.get_roadmap(code)


@router.get("/sample-lessons/{lesson_id}", response_model=SampleLesson, summary="Học thử bài mẫu (UC01)")
def sample_lesson(lesson_id: UUID):
    return service.get_sample_lesson(str(lesson_id))
