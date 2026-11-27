from pydantic import BaseModel, Field


class KanaLessonOut(BaseModel):
    id: str
    code: str
    title: str
    description: str | None = None
    order_no: int
    milestone_title: str | None = None
    pass_ratio: float = 0.8


class KanaProgressOut(BaseModel):
    is_completed: bool = False
    best_ratio: float | None = None


class KanaStateOut(BaseModel):
    lesson: KanaLessonOut
    state: dict | None = None  # bước đang học do frontend tự quy định; None: chưa học hoặc đã học xong
    progress: KanaProgressOut
    next_lesson: dict | None = None  # {id, code, title, kind} của bài kế tiếp trong lộ trình


class KanaStateIn(BaseModel):
    state: dict


class KanaAnswer(BaseModel):
    kana: str = Field(min_length=1, max_length=3)
    correct: bool


class KanaAnswersIn(BaseModel):
    items: list[KanaAnswer] = Field(min_length=1, max_length=100)
    review: bool = False  # True: đang luyện ở trang Chữ cần ôn (trả lời đúng thì gỡ chữ khỏi danh sách)


class KanaCompleteIn(BaseModel):
    ratio: float = Field(ge=0, le=1)  # tỉ lệ đúng của bài kiểm tra cuối bài chữ cái


class KanaSkipIn(BaseModel):
    correct: int = Field(ge=0)
    total: int = Field(ge=1, le=200)
