"""CMS: biên soạn bài học, ngân hàng câu hỏi, kiểm duyệt và xuất bản, lộ trình, AI Content Assistant.

Phụ trách: Long · Use case: UC23, UC24, UC25, UC26, UC27 (đặc tả ở docs/Bao_cao_phan_tich_yeu_cau.docx, Chương 6)
Chỉ người phụ trách sửa thư mục này. Cần dữ liệu của module khác thì gọi service của module đó
hoặc nhắn người phụ trách, không sửa file của người khác.

Mọi endpoint trong module này yêu cầu tài khoản Admin (đã gắn sẵn ở router).

Gợi ý tách file khi code: router.py (endpoint), schemas.py (Pydantic), service.py (nghiệp vụ, gọi Supabase).
"""
from fastapi import APIRouter, Depends

from app.core.security import require_admin

router = APIRouter(prefix="/admin/content", tags=["admin_content"], dependencies=[Depends(require_admin)])


@router.get("/_status")
def module_status() -> dict:
    """Endpoint giữ chỗ để thấy module trong /docs. Xoá khi module có endpoint thật."""
    return {"module": "admin_content", "owner": "Long", "use_cases": "UC23, UC24, UC25, UC26, UC27", "status": "todo"}
