"""Học theo lộ trình: bài học, từ vựng, ngữ pháp, Kanji, mở khóa bài.

Phụ trách: Chiến · Use case: UC07, UC08, UC09, UC10 (đặc tả ở docs/Bao_cao_phan_tich_yeu_cau.docx, Chương 6)
Router chỉ khai báo đường dẫn và gọi service; nghiệp vụ nằm ở service.py, dữ liệu vào/ra ở schemas.py.
"""
from uuid import UUID

from fastapi import APIRouter, Depends

from app.core.security import CurrentUser, get_current_user
from app.modules.learning import plan, service
from app.modules.learning.schemas import LessonDetail, ProgressIn, ProgressOut, RoadmapOut

router = APIRouter(prefix="/learning", tags=["learning"])


@router.get("/my-roadmap", response_model=RoadmapOut, summary="Lộ trình của tôi (UC07)")
def my_roadmap(user: CurrentUser = Depends(get_current_user)):
    return service.get_my_roadmap(user.id)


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
