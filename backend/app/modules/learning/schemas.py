"""Dữ liệu vào/ra của module learning (Pydantic). FastAPI dựa vào đây để kiểm tra dữ liệu và vẽ trang /docs."""
from typing import Any, Literal

from pydantic import BaseModel


class LessonItem(BaseModel):
    """Một bài trong danh sách lộ trình."""

    id: str
    code: str
    order_no: int
    title: str
    description: str | None = None
    is_sample: bool = False
    is_unlocked: bool            # bài trước đã đạt ngưỡng thì mở (UC07)
    is_completed: bool           # đã đạt ngưỡng của bài kiểm tra cuối bài
    vocab_done: bool = False
    kanji_done: bool = False
    grammar_done: bool = False
    practice_done: bool = False
    best_ratio: float | None = None


class MilestoneItem(BaseModel):
    id: str
    order_no: int
    title: str
    pass_ratio: float
    lessons: list[LessonItem]


class RoadmapInfo(BaseModel):
    id: str
    code: str
    title: str
    level: str
    description: str | None = None
    estimated_weeks: int | None = None


class MyRoadmap(BaseModel):
    roadmap: RoadmapInfo
    milestones: list[MilestoneItem]
    total_lessons: int
    completed_lessons: int
    next_lesson_id: str | None = None   # bài đầu tiên đã mở mà chưa hoàn thành


class VocabularyItem(BaseModel):
    id: str
    order_no: int
    word: str
    furigana: str
    han_viet: str | None = None
    meaning_vi: str
    example_ja: str | None = None
    example_vi: str | None = None
    audio_url: str | None = None


class KanjiItem(BaseModel):
    id: str
    order_no: int
    character: str
    on_reading: str | None = None
    kun_reading: str | None = None
    han_viet: str | None = None
    meaning_vi: str
    radical: str | None = None
    stroke_count: int | None = None
    stroke_data: Any | None = None
    compounds: list[dict[str, Any]] = []
    mnemonic: str | None = None


class GrammarItem(BaseModel):
    id: str
    order_no: int
    pattern: str
    meaning_vi: str
    usage: str | None = None
    notes: str | None = None
    examples: list[dict[str, Any]] = []


class LessonProgress(BaseModel):
    vocab_done: bool = False
    kanji_done: bool = False
    grammar_done: bool = False
    practice_done: bool = False
    best_ratio: float | None = None
    completed: bool = False


class LessonInfo(BaseModel):
    id: str
    code: str
    order_no: int
    title: str
    level: str
    description: str | None = None
    is_sample: bool = False


class LessonDetail(BaseModel):
    lesson: LessonInfo
    vocabulary: list[VocabularyItem]
    kanji: list[KanjiItem]
    grammar: list[GrammarItem]
    progress: LessonProgress


class ProgressBody(BaseModel):
    """Học viên vừa học xong phần nào của bài."""

    part: Literal["vocab", "kanji", "grammar"]
