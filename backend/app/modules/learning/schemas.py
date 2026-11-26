from typing import Literal
from pydantic import BaseModel


#Lo trinh hoc cua toi
class LessonItem(BaseModel):
    id: str
    code: str
    order_no: int
    title: str
    description: str | None = None
    kind: str = "standard"  # "kana": bài chữ cái, học ở trang riêng (migration 005)
    is_unlocked: bool
    is_completed: bool
    vocab_done: bool = False
    kanji_done:bool = False
    grammar_done: bool = False
    best_ratio: float | None = None

class MilestoneItem(BaseModel):
    id: str
    order_no: int
    title: str
    pass_ratio: float
    lessons: list[LessonItem]

class RoadmapOut(BaseModel):
    id: str
    code: str
    title: str
    level: str
    description: str | None = None
    milestones: list[MilestoneItem]

#Chi tiet bai hoc
class VocabularyOut(BaseModel):
    id: str
    order_no: int
    word: str
    furigana: str
    han_viet: str | None = None
    meaning_vi: str
    example_ja:str | None = None
    example_vi: str | None = None
    audio_url: str | None = None

class KanjiOut(BaseModel):
    id: str
    order_no: int
    character: str
    on_reading: str | None = None
    kun_reading: str | None = None
    han_viet: str | None = None
    meaning_vi: str
    radical: str | None = None
    stroke_count: int | None = None
    compounds: list[dict] = []

class GrammarOut(BaseModel):
    id: str
    order_no: int
    pattern: str
    meaning_vi: str
    usage: str | None = None
    notes: str | None = None
    examples: list[dict] = []

class ProgressOut(BaseModel):
    lesson_id: str
    vocab_done: bool = False
    kanji_done: bool = False
    grammar_done: bool = False
    practice_done: bool = False
    best_ratio: float | None = None
    is_completed: bool = False

class LessonDetail(BaseModel):
    id: str
    code: str
    title: str
    description: str | None
    level: str
    kind: str = "standard"
    vocabulary: list[VocabularyOut]
    kanji: list[KanjiOut]
    grammar: list[GrammarOut]
    progress: ProgressOut

class ProgressIn(BaseModel):
    part: Literal["vocab", "kanji", "grammar"]
