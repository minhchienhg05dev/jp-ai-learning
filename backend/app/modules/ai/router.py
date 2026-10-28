"""Tính năng AI cho học viên: giải thích lỗi sai, placement, Kaiwa, phát âm, Kanji viết tay, gợi nhớ, lọc an toàn.

Phụ trách: Chiến · Use case: UC16, UC17, UC18, UC19, UC20, UC21, UCA (đặc tả ở docs/Bao_cao_phan_tich_yeu_cau.docx, Chương 6)
Chỉ người phụ trách sửa thư mục này. Cần dữ liệu của module khác thì gọi service của module đó
hoặc nhắn người phụ trách, không sửa file của người khác.

Gợi ý tách file khi code: router.py (endpoint), schemas.py (Pydantic), service.py (nghiệp vụ, gọi Supabase).
"""
from fastapi import APIRouter

router = APIRouter(prefix="/ai", tags=["ai"])


@router.get("/_status")
def module_status() -> dict:
    """Endpoint giữ chỗ để thấy module trong /docs. Xoá khi module có endpoint thật."""
    return {"module": "ai", "owner": "Chiến", "use_cases": "UC16, UC17, UC18, UC19, UC20, UC21, UCA", "status": "todo"}
