"""CMS: biên soạn bài học, ngân hàng câu hỏi, kiểm duyệt và xuất bản, lộ trình, AI Content Assistant.

Phụ trách: Long · Use case: UC23, UC24, UC25, UC26, UC27 (đặc tả ở docs/Bao_cao_phan_tich_yeu_cau.docx, Chương 6)
Đợt 1: UC23, UC25, UC26. Đợt 2: UC27 (thiết kế lộ trình), UC24 (AI Content Assistant).

Phân quyền:
- Xem: mọi tài khoản Admin (gắn ở router).
- Soạn bài, soạn câu hỏi, gửi duyệt: editor, superadmin.
- Duyệt, xuất bản, ẩn: moderator, superadmin. Không ai được duyệt nội dung của chính mình (BR13).
"""
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends

from app.core.security import CurrentUser, require_admin, require_roles
from app.modules.admin_content import service
from app.modules.admin_content.schemas import (
    GrammarListIn,
    KanjiListIn,
    LessonIn,
    LessonUpdate,
    QuestionIn,
    ReviewIn,
    VocabularyListIn,
)

router = APIRouter(prefix="/admin/content", tags=["admin_content"], dependencies=[Depends(require_admin)])

editor = require_roles("editor", "superadmin")
moderator = require_roles("moderator", "superadmin")


# ---------------------------------------------------------------- tổng quan
@router.get("/summary", summary="Số bài, số câu hỏi theo trạng thái")
def summary():
    return service.summary()


@router.get("/milestones", summary="Danh sách chặng để gán bài")
def milestones():
    return service.milestones()


# ---------------------------------------------------------------- bài học (UC23)
@router.get("/lessons", summary="Danh sách bài học (UC23)")
def list_lessons(status: str | None = None, level: str | None = None):
    return service.list_lessons(status, level)


@router.post("/lessons", status_code=201, summary="Tạo bài học nháp (UC23)")
def create_lesson(body: LessonIn, user: CurrentUser = Depends(editor)):
    return service.create_lesson(user, body.model_dump())


@router.get("/lessons/{lesson_id}", summary="Chi tiết bài học kèm nội dung, câu hỏi, nhận xét duyệt")
def get_lesson(lesson_id: UUID):
    return service.get_lesson(str(lesson_id))


@router.put("/lessons/{lesson_id}", summary="Sửa thông tin bài (chỉ khi nháp hoặc cần sửa)")
def update_lesson(lesson_id: UUID, body: LessonUpdate, user: CurrentUser = Depends(editor)):
    return service.update_lesson(str(lesson_id), body.model_dump(exclude_unset=True))


@router.put("/lessons/{lesson_id}/vocabulary", summary="Ghi đè danh sách từ vựng (BR08: tối đa 20)")
def put_vocabulary(lesson_id: UUID, body: VocabularyListIn, user: CurrentUser = Depends(editor)):
    return service.replace_part(str(lesson_id), "vocabulary", [i.model_dump() for i in body.items])


@router.put("/lessons/{lesson_id}/kanji", summary="Ghi đè danh sách Kanji (BR08: tối đa 5)")
def put_kanji(lesson_id: UUID, body: KanjiListIn, user: CurrentUser = Depends(editor)):
    return service.replace_part(str(lesson_id), "kanji", [i.model_dump() for i in body.items])


@router.put("/lessons/{lesson_id}/grammar", summary="Ghi đè danh sách ngữ pháp (BR08: tối đa 3, mỗi mẫu 3 ví dụ)")
def put_grammar(lesson_id: UUID, body: GrammarListIn, user: CurrentUser = Depends(editor)):
    return service.replace_part(str(lesson_id), "grammar", [i.model_dump() for i in body.items])


@router.post("/lessons/{lesson_id}/submit", summary="Gửi duyệt bài kèm câu hỏi (UC23)")
def submit_lesson(lesson_id: UUID, user: CurrentUser = Depends(editor)):
    return service.submit_lesson(str(lesson_id))


# ---------------------------------------------------------------- câu hỏi (UC26)
@router.get("/questions", summary="Ngân hàng câu hỏi (UC26)")
def list_questions(lesson_id: str | None = None, skill: str | None = None, status: str | None = None, q: str | None = None):
    return service.list_questions(lesson_id, skill, status, q)


@router.post("/questions", status_code=201, summary="Tạo câu hỏi nháp (BR12)")
def create_question(body: QuestionIn, user: CurrentUser = Depends(editor)):
    return service.create_question(user, body.model_dump())


@router.put("/questions/{question_id}", summary="Sửa câu hỏi (chỉ khi nháp hoặc cần sửa)")
def update_question(question_id: UUID, body: QuestionIn, user: CurrentUser = Depends(editor)):
    return service.update_question(str(question_id), body.model_dump())


@router.post("/questions/{question_id}/submit", summary="Gửi duyệt riêng một câu hỏi")
def submit_question(question_id: UUID, user: CurrentUser = Depends(editor)):
    return service.submit_question(str(question_id))


@router.post("/questions/{question_id}/archive", summary="Lưu trữ câu hỏi (không xoá cứng)")
def archive_question(question_id: UUID, user: CurrentUser = Depends(editor)):
    return service.archive_question(str(question_id))


# ---------------------------------------------------------------- kiểm duyệt và xuất bản (UC25)
@router.get("/reviews/queue", summary="Hàng chờ duyệt (UC25)")
def review_queue():
    return service.review_queue()


@router.get("/reviews/history", summary="Lịch sử duyệt của một nội dung")
def review_history(entity_type: Literal["lesson", "question"], entity_id: UUID):
    return service.history(entity_type, str(entity_id))


@router.post("/reviews", summary="Duyệt / yêu cầu sửa / từ chối (BR13)")
def review(body: ReviewIn, user: CurrentUser = Depends(moderator)):
    return service.review(user, body.entity_type, body.entity_id, body.decision, body.comment)


@router.post("/lessons/{lesson_id}/publish", summary="Xuất bản bài đã duyệt cùng câu hỏi (UC25)")
def publish_lesson(lesson_id: UUID, user: CurrentUser = Depends(moderator)):
    return service.publish_lesson(str(lesson_id))


@router.post("/questions/{question_id}/publish", summary="Xuất bản câu hỏi đã duyệt")
def publish_question(question_id: UUID, user: CurrentUser = Depends(moderator)):
    return service.publish_question(str(question_id))


@router.post("/lessons/{lesson_id}/hide", summary="Ẩn bài đang xuất bản")
def hide_lesson(lesson_id: UUID, user: CurrentUser = Depends(moderator)):
    return service.hide_lesson(str(lesson_id))
