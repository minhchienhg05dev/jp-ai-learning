"""Học theo lộ trình: bài học, từ vựng, ngữ pháp, Kanji, mở khóa bài.

Phụ trách: Chiến · Use case: UC07, UC08, UC09, UC10 (đặc tả ở docs/Bao_cao_phan_tich_yeu_cau.docx, Chương 6)
Chỉ người phụ trách sửa thư mục này. Cần dữ liệu của module khác thì gọi service của module đó
hoặc nhắn người phụ trách, không sửa file của người khác.

Gợi ý tách file khi code: router.py (endpoint), schemas.py (Pydantic), service.py (nghiệp vụ, gọi Supabase).
"""
from fastapi import APIRouter

router = APIRouter(prefix="/learning", tags=["learning"])


@router.get("/_status")
def module_status() -> dict:
    """Endpoint giữ chỗ để thấy module trong /docs. Xoá khi module có endpoint thật."""
    return {"module": "learning", "owner": "Chiến", "use_cases": "UC07, UC08, UC09, UC10", "status": "todo"}
