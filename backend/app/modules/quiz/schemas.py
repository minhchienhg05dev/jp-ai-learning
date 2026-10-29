"""Dữ liệu vào/ra của module quiz (UC12)."""
from pydantic import BaseModel


# ---------- Bắt đầu bài kiểm tra ----------
class OptionOut(BaseModel):
    key: str
    text: str


class QuestionOut(BaseModel):
    """Câu hỏi gửi cho người làm bài: KHÔNG có đáp án đúng và lời giải thích."""
    id: str
    code: str
    skill: str
    question_text: str
    passage: str | None = None
    audio_url: str | None = None
    options: list[OptionOut]


class QuizStart(BaseModel):
    attempt_id: str
    lesson_id: str
    lesson_title: str
    pass_ratio: float
    questions: list[QuestionOut]


# ---------- Nộp bài ----------
class AnswerIn(BaseModel):
    question_id: str
    chosen_key: str | None = None   # để trống = bỏ qua câu này (tính là sai)


class SubmitIn(BaseModel):
    answers: list[AnswerIn]


class OptionResult(BaseModel):
    key: str
    text: str
    explain: str | None = None      # vì sao phương án này đúng/sai (mẫu biểu MB02)


class QuestionResult(BaseModel):
    question_id: str
    question_text: str
    chosen_key: str | None
    correct_key: str
    is_correct: bool
    explanation: str
    options: list[OptionResult]


class QuizResult(BaseModel):
    attempt_id: str
    lesson_id: str
    total: int
    correct: int
    correct_ratio: float
    pass_ratio: float
    passed: bool
    newly_completed: bool           # lần này mới đạt ngưỡng -> bài sau vừa được mở khoá
    details: list[QuestionResult]


# ---------- Sổ tay lỗi sai ----------
class MistakeOut(BaseModel):
    question_id: str
    lesson_id: str | None = None
    lesson_code: str | None = None
    question_text: str
    options: list[OptionResult]
    correct_key: str
    explanation: str
    wrong_count: int
    correct_streak: int
    last_wrong_at: str
