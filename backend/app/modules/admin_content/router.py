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

from urllib.parse import quote

from fastapi import APIRouter, Depends, File, HTTPException, Response, UploadFile
from pydantic import BaseModel, Field

from app.core.security import CurrentUser, require_admin, require_roles
from app.modules.admin_content import assistant, excel_import, roadmap, service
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


# ---------------------------------------------------------------- nhập, xuất bài học bằng Excel (UC23 mở rộng)
XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


def _xlsx(content: bytes, filename: str) -> Response:
    return Response(content, media_type=XLSX, headers={"Content-Disposition": f"attachment; filename*=UTF-8''{quote(filename)}"})


def _read_upload(file: UploadFile) -> bytes:
    if not (file.filename or "").lower().endswith(".xlsx"):
        raise HTTPException(422, "Chỉ nhận file Excel .xlsx (file .xls cũ hãy mở bằng Excel rồi Lưu thành .xlsx)")
    content = file.file.read(excel_import.MAX_FILE_BYTES + 1)
    if len(content) > excel_import.MAX_FILE_BYTES:
        raise HTTPException(413, "File quá lớn (tối đa 5 MB)")
    return content


@router.get("/excel/template", summary="Tải file Excel mẫu để nhập bài")
def excel_template():
    return _xlsx(excel_import.template_workbook(), "mau_nhap_bai_hoc.xlsx")


@router.get("/excel/export", summary="Xuất các bài của một lộ trình ra Excel (cùng khuôn với file nhập)")
def excel_export(roadmap: str = "ROADMAP_N5"):
    content = excel_import.export_workbook(excel_import.get_admin_client(), roadmap.upper())
    if content is None:
        raise HTTPException(404, f"Không tìm thấy lộ trình {roadmap}")
    return _xlsx(content, f"bai_hoc_{roadmap.upper()}.xlsx")


@router.post("/excel/preview", summary="Kiểm tra file Excel, chưa ghi gì vào database")
def excel_preview(file: UploadFile = File(...), user: CurrentUser = Depends(editor)):
    return excel_import.preview(excel_import.get_admin_client(), _read_upload(file))


@router.post("/excel/import", summary="Nhập bài từ Excel vào hàng chờ duyệt (có lỗi thì không nhập gì)")
def excel_run_import(file: UploadFile = File(...), user: CurrentUser = Depends(editor)):
    # Hàm thường (không async) để FastAPI chạy trong luồng riêng: nạp nhiều bài mất vài giây, không chặn request khác
    return excel_import.run_import(excel_import.get_admin_client(), _read_upload(file), user.id)


# ---------------------------------------------------------------- thiết kế lộ trình (UC27)
class RoadmapIn(BaseModel):
    code: str = Field(min_length=3, max_length=40)
    title: str = Field(min_length=3, max_length=120)
    level: Literal["N5", "N4", "N3", "N2", "N1"]
    description: str | None = Field(None, max_length=1000)
    estimated_weeks: int | None = Field(None, ge=1, le=104)


class RoadmapUpdate(BaseModel):
    title: str | None = Field(None, min_length=3, max_length=120)
    description: str | None = Field(None, max_length=1000)
    estimated_weeks: int | None = Field(None, ge=1, le=104)


class MilestoneIn(BaseModel):
    title: str = Field(min_length=2, max_length=120)
    description: str | None = Field(None, max_length=500)
    pass_ratio: float = 0.8


class MilestoneUpdate(BaseModel):
    title: str | None = Field(None, min_length=2, max_length=120)
    description: str | None = Field(None, max_length=500)
    pass_ratio: float | None = None


class LayoutItem(BaseModel):
    id: str
    lesson_ids: list[str] = []


class LayoutIn(BaseModel):
    milestones: list[LayoutItem]


@router.get("/roadmaps", summary="Các lộ trình kèm chặng, bài trong chặng và bài chưa xếp (UC27)")
def list_roadmaps():
    return roadmap.list_roadmaps()


@router.post("/roadmaps", status_code=201, summary="Tạo lộ trình nháp")
def create_roadmap(body: RoadmapIn, user: CurrentUser = Depends(editor)):
    return roadmap.create_roadmap(user, body.model_dump())


@router.put("/roadmaps/{roadmap_id}", summary="Sửa tên, mô tả, số tuần dự kiến")
def update_roadmap(roadmap_id: str, body: RoadmapUpdate, user: CurrentUser = Depends(editor)):
    return roadmap.update_roadmap(user, roadmap_id, body.model_dump(exclude_none=True))


@router.post("/roadmaps/{roadmap_id}/milestones", status_code=201, summary="Thêm chặng vào cuối lộ trình (BR07)")
def add_milestone(roadmap_id: str, body: MilestoneIn, user: CurrentUser = Depends(editor)):
    return roadmap.add_milestone(user, roadmap_id, body.model_dump())


@router.put("/milestones/{milestone_id}", summary="Sửa tên, mô tả, ngưỡng qua chặng")
def update_milestone(milestone_id: str, body: MilestoneUpdate, user: CurrentUser = Depends(editor)):
    return roadmap.update_milestone(user, milestone_id, body.model_dump(exclude_none=True))


@router.delete("/milestones/{milestone_id}", summary="Xoá chặng trống")
def delete_milestone(milestone_id: str, user: CurrentUser = Depends(editor)):
    return roadmap.delete_milestone(user, milestone_id)


@router.put("/roadmaps/{roadmap_id}/layout", summary="Lưu thứ tự chặng và bài trong chặng (BR08: tối đa 5 bài/chặng)")
def save_layout(roadmap_id: str, body: LayoutIn, user: CurrentUser = Depends(editor)):
    return roadmap.save_layout(user, roadmap_id, [m.model_dump() for m in body.milestones])


@router.post("/roadmaps/{roadmap_id}/publish", summary="Xuất bản lộ trình")
def publish_roadmap(roadmap_id: str, user: CurrentUser = Depends(moderator)):
    return roadmap.publish_roadmap(user, roadmap_id)



# ---------------------------------------------------------------- trợ lý soạn bài (UC24)
class AssistQuestionsIn(BaseModel):
    passage: str = Field(min_length=20, max_length=4000)
    level: Literal["N5", "N4", "N3", "N2", "N1"] = "N5"
    count: int = Field(3, ge=1, le=5)


class AssistExamplesIn(BaseModel):
    term: str = Field(min_length=1, max_length=40)
    level: Literal["N5", "N4", "N3", "N2", "N1"] = "N5"
    count: int = Field(3, ge=1, le=6)


class ProofreadIn(BaseModel):
    text: str = Field(min_length=1, max_length=5000)


@router.post("/assist/questions", summary="Sinh câu hỏi trắc nghiệm từ bài đọc (UC24.1)")
def assist_questions(body: AssistQuestionsIn, user: CurrentUser = Depends(editor)):
    return assistant.gen_questions(user, body.passage, body.level, body.count)


@router.post("/assist/examples", summary="Gợi ý câu ví dụ theo cấp độ (UC24.2)")
def assist_examples(body: AssistExamplesIn, user: CurrentUser = Depends(editor)):
    return assistant.gen_examples(user, body.term, body.level, body.count)


@router.post("/assist/proofread", summary="Rà soát chính tả, ngữ pháp tiếng Nhật (UC24.3)")
def assist_proofread(body: ProofreadIn, user: CurrentUser = Depends(editor)):
    return assistant.proofread(user, body.text)
