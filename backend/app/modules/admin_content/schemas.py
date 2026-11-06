"""Dữ liệu vào/ra của module admin_content (UC23, UC25, UC26)."""
from typing import Literal

from pydantic import BaseModel, Field

Level = Literal["N5", "N4", "N3", "N2", "N1"]
Skill = Literal["vocabulary", "grammar", "kanji", "listening", "reading"]


# ---------- Bài học (UC23) ----------
class LessonIn(BaseModel):
    code: str = Field(pattern=r"^N[1-5]_L\d{2,3}$", description="Ví dụ N5_L06")
    title: str = Field(min_length=3, max_length=120)
    level: Level
    milestone_id: str | None = None
    order_no: int = Field(ge=1, default=1)
    description: str | None = None
    is_sample: bool = False


class LessonUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=120)
    milestone_id: str | None = None
    order_no: int | None = Field(default=None, ge=1)
    description: str | None = None
    is_sample: bool | None = None


class VocabularyIn(BaseModel):
    word: str = Field(min_length=1)
    furigana: str = Field(min_length=1)
    han_viet: str | None = None
    meaning_vi: str = Field(min_length=1)
    example_ja: str | None = None
    example_vi: str | None = None


class CompoundIn(BaseModel):
    word: str
    furigana: str = ""
    meaning_vi: str = ""


class KanjiIn(BaseModel):
    character: str = Field(min_length=1, max_length=2)
    on_reading: str | None = None
    kun_reading: str | None = None
    han_viet: str | None = None
    meaning_vi: str = Field(min_length=1)
    radical: str | None = None
    stroke_count: int | None = Field(default=None, ge=1, le=40)
    compounds: list[CompoundIn] = []


class ExampleIn(BaseModel):
    ja: str = Field(min_length=1)
    vi: str = Field(min_length=1)


class GrammarIn(BaseModel):
    pattern: str = Field(min_length=1)
    meaning_vi: str = Field(min_length=1)
    usage: str | None = None
    notes: str | None = None
    examples: list[ExampleIn] = []


# Ghi đè toàn bộ danh sách của một phần trong bài
class VocabularyListIn(BaseModel):
    items: list[VocabularyIn]


class KanjiListIn(BaseModel):
    items: list[KanjiIn]


class GrammarListIn(BaseModel):
    items: list[GrammarIn]


# ---------- Câu hỏi (UC26) ----------
class OptionIn(BaseModel):
    key: Literal["A", "B", "C", "D"]
    text: str = Field(min_length=1)
    explain: str = Field(min_length=1)


class QuestionIn(BaseModel):
    lesson_id: str
    code: str | None = Field(default=None, description="Bỏ trống để tự sinh, ví dụ Q_N5_L06_001")
    skill: Skill
    jlpt_type: str = "multiple_choice"
    difficulty: float = Field(default=0.5, ge=0, le=1)
    question_text: str = Field(min_length=1)
    passage: str | None = None
    options: list[OptionIn]
    correct_key: Literal["A", "B", "C", "D"]
    explanation: str = Field(min_length=1)
    ai_generated: bool = False  # soạn bằng trợ lý AI (UC24), vẫn phải qua kiểm duyệt


# ---------- Kiểm duyệt (UC25) ----------
class ReviewIn(BaseModel):
    entity_type: Literal["lesson", "question"]
    entity_id: str
    decision: Literal["approve", "request_changes", "reject"]
    comment: str | None = None
