"""Quy tắc nội dung dùng chung khi biên soạn (giống scripts/import_seed.py).

BR08: mỗi bài tối đa 20 từ vựng, 5 Kanji, 3 mẫu ngữ pháp; mỗi mẫu ngữ pháp ít nhất 3 câu ví dụ.
BR12: mỗi câu hỏi đúng 4 phương án, một đáp án đúng, có giải thích tổng và giải thích từng phương án.
"""
from fastapi import HTTPException, status

MAX_ITEMS = {"vocabulary": 20, "kanji": 5, "grammar": 3}
PART_LABEL = {"vocabulary": "từ vựng", "kanji": "chữ Kanji", "grammar": "mẫu ngữ pháp"}


def unprocessable(msg: str) -> HTTPException:
    return HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, msg)


def check_part_count(part: str, items: list) -> None:
    limit = MAX_ITEMS[part]
    if len(items) > limit:
        raise unprocessable(f"Mỗi bài tối đa {limit} {PART_LABEL[part]}, đang có {len(items)}")


def check_grammar_examples(items: list[dict]) -> None:
    for i, g in enumerate(items, 1):
        if len(g.get("examples", [])) < 3:
            raise unprocessable(f"Mẫu ngữ pháp thứ {i} cần ít nhất 3 câu ví dụ song ngữ")


def check_question(options: list[dict], correct_key: str, explanation: str) -> None:
    if len(options) != 4:
        raise unprocessable(f"Câu hỏi phải có đúng 4 phương án, đang có {len(options)}")
    keys = [o["key"] for o in options]
    if len(set(keys)) != 4:
        raise unprocessable("Các phương án phải có key khác nhau (A, B, C, D)")
    if correct_key not in keys:
        raise unprocessable("Đáp án đúng phải là một trong các phương án")
    if not explanation.strip():
        raise unprocessable("Câu hỏi bắt buộc có giải thích tổng (BR12)")
    for o in options:
        if not str(o.get("explain", "")).strip():
            raise unprocessable(f"Phương án {o['key']} thiếu giải thích (BR12)")
