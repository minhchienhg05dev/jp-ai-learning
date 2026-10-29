"""Dữ liệu vào/ra của module catalog (UC01). Không có câu hỏi hay đáp án."""
from pydantic import BaseModel

from app.modules.learning.schemas import GrammarOut, KanjiOut, VocabularyOut


class RoadmapCard(BaseModel):
    id: str
    code: str
    title: str
    level: str
    description: str | None = None
    estimated_weeks: int | None = None
    lesson_count: int


class PublicLesson(BaseModel):
    id: str
    code: str
    order_no: int
    title: str
    description: str | None = None
    is_sample: bool


class PublicMilestone(BaseModel):
    id: str
    order_no: int
    title: str
    lessons: list[PublicLesson]


class RoadmapPublic(BaseModel):
    id: str
    code: str
    title: str
    level: str
    description: str | None = None
    estimated_weeks: int | None = None
    milestones: list[PublicMilestone]


class SampleLesson(BaseModel):
    id: str
    code: str
    title: str
    description: str | None = None
    level: str
    vocabulary: list[VocabularyOut]
    kanji: list[KanjiOut]
    grammar: list[GrammarOut]
