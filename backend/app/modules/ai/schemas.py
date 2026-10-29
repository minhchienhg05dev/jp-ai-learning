"""Dữ liệu vào/ra của module ai. Đợt 1: AI giải thích lỗi sai (UC19)."""
from typing import Literal

from pydantic import BaseModel


class ExplainIn(BaseModel):
    question_id: str
    chosen_key: str | None = None


class ExplainOut(BaseModel):
    content: str
    source: Literal["ai", "cache", "fallback"]  # ai: AI vừa tạo; cache: bản đã kiểm duyệt; fallback: AI tắt/lỗi
    ai_generated: bool                          # true thì giao diện gắn nhãn "Nội dung do AI tạo"
    log_id: str | None = None                   # dùng để học viên đánh giá Hữu ích / Sai


class RatingIn(BaseModel):
    rating: Literal["helpful", "wrong"]
