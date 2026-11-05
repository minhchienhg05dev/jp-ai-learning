"""Dashboard tiến độ học viên (UC14). Nghiệp vụ ở service.py, chuỗi ngày học ở activity.py."""
from fastapi import APIRouter, Depends

from app.core.security import CurrentUser, get_current_user
from app.modules.progress import service

router = APIRouter(prefix="/progress", tags=["progress"])


@router.get("/overview", summary="Tổng quan tiến độ: lộ trình, chuỗi ngày, thời gian học, kỹ năng, lịch sử (FR-20)")
def overview(user: CurrentUser = Depends(get_current_user)) -> dict:
    return service.overview(user)


@router.post("/ping", summary="Ghi nhận 1 phút học (frontend gửi mỗi phút khi đang học)")
def ping(user: CurrentUser = Depends(get_current_user)) -> dict:
    return service.ping(user)
