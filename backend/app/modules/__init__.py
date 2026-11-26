"""Danh sách router của các module. Phụ trách: Long (nhóm trưởng).

Thêm module mới: tạo thư mục app/modules/<ten_module>/router.py rồi thêm vào danh sách dưới.
"""
from app.modules.auth.router import router as auth_router
from app.modules.password.router import router as password_router
from app.modules.catalog.router import router as catalog_router
from app.modules.guest_test.router import router as guest_test_router
from app.modules.learning.router import router as learning_router
from app.modules.kana.router import router as kana_router
from app.modules.quiz.router import router as quiz_router
from app.modules.ai.router import router as ai_router
from app.modules.srs.router import router as srs_router
from app.modules.exam.router import router as exam_router
from app.modules.profile.router import router as profile_router
from app.modules.progress.router import router as progress_router
from app.modules.feedback.router import router as feedback_router
from app.modules.admin_content.router import router as admin_content_router
from app.modules.admin_ai.router import router as admin_ai_router
from app.modules.admin_users.router import router as admin_users_router
from app.modules.notify.router import router as notify_router

ROUTERS = [
    auth_router,
    password_router,
    catalog_router,
    guest_test_router,
    learning_router,
    kana_router,
    quiz_router,
    ai_router,
    srs_router,
    exam_router,
    profile_router,
    progress_router,
    feedback_router,
    admin_content_router,
    admin_ai_router,
    admin_users_router,
    notify_router,
]
