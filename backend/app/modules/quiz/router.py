"""Bài kiểm tra cuối bài/chặng, chấm điểm, sổ tay lỗi sai.

Phụ trách: Chiến · Use case: UC12 (đặc tả ở docs/Bao_cao_phan_tich_yeu_cau.docx, Chương 6)
Chỉ người phụ trách sửa thư mục này. Cần dữ liệu của module khác thì gọi service của module đó
hoặc nhắn người phụ trách, không sửa file của người khác.

Gợi ý tách file khi code: router.py (endpoint), schemas.py (Pydantic), service.py (nghiệp vụ, gọi Supabase).
"""
from fastapi import APIRouter

router = APIRouter(prefix="/quiz", tags=["quiz"])


@router.get("/_status")
def module_status() -> dict:
    """Endpoint giữ chỗ để thấy module trong /docs. Xoá khi module có endpoint thật."""
    return {"module": "quiz", "owner": "Chiến", "use_cases": "UC12", "status": "todo"}
