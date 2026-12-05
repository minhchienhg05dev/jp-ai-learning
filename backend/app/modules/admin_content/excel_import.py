"""Nhập và xuất bài học bằng file Excel (mở rộng UC23, soạn nhiều bài một lúc). Phụ trách: Chiến.

Một file Excel chứa được nhiều bài, chia sheet: Lộ trình, Chặng, Bài, Từ vựng, Kanji, Ngữ pháp, Câu hỏi.
Mỗi dòng ở sheet Từ vựng / Kanji / Ngữ pháp / Câu hỏi ghi "Mã bài" để biết thuộc bài nào.

Luồng nhập: đọc file -> chuyển về đúng dạng JSON của backend/db/seed -> kiểm tra theo quy tắc của
scripts/import_seed.py (BR08, BR12) kèm số dòng bị lỗi -> đối chiếu database (chặng còn chỗ không, bài đã xuất bản
chưa) -> nạp bằng scripts.import_seed.import_one ở chế độ Chờ duyệt. Bài đã xuất bản giữ nguyên, muốn sửa thì ẩn bài
trước. Người nhập được ghi là người soạn, nên phải người khác duyệt (BR13).

Xuất ra Excel dùng cùng khuôn, nên có thể: xuất -> sửa trong Excel -> nhập lại (giữ nguyên mã bài, mã câu hỏi thì
cập nhật đúng bài, đúng câu cũ).
"""
from __future__ import annotations

import re
from io import BytesIO

from openpyxl import Workbook, load_workbook
from openpyxl.comments import Comment
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

from app.core.supabase import get_admin_client  # noqa: F401 (router lấy client qua module này để test thay được)
from scripts.import_seed import LEVELS, MAX_GRAMMAR, MAX_KANJI, MAX_VOCAB, SKILLS, import_one, validate

MAX_LESSONS_PER_MILESTONE = 5  # BR08, giống roadmap.py
MIN_QUESTIONS_PER_LESSON = 3  # giống service.submit_lesson: bài gửi duyệt cần ít nhất 3 câu hỏi
MIN_EXAMPLES = 3
TEMPLATE_EXAMPLE_COLUMNS = 4  # số cặp cột "Ví dụ n" trong file mẫu; file nhập có thể thêm cột Ví dụ 5, 6...
MAX_FILE_BYTES = 5 * 1024 * 1024
LESSON_CODE = re.compile(r"^N[1-5]_L\d{2,3}$")
EXAMPLE_HEADER = re.compile(r"^ví dụ (\d+) tiếng (nhật|việt)$")
OPTION_KEYS = ("A", "B", "C", "D")

SKILL_LABELS = {"vocabulary": "Từ vựng", "grammar": "Ngữ pháp", "kanji": "Kanji", "listening": "Nghe", "reading": "Đọc"}
SKILL_FROM_TEXT = {**{k: k for k in SKILLS}, **{v.lower(): k for k, v in SKILL_LABELS.items()}}

# (khoá, tiêu đề cột, độ rộng, ghi chú hiện khi rê chuột vào tiêu đề)
COLUMNS: dict[str, tuple[str, list[tuple[str, str, int, str | None]]]] = {
    "roadmap": (
        "Lộ trình",
        [
            ("code", "Mã lộ trình", 16, "Ví dụ ROADMAP_N5. Chỉ điền 1 dòng. Bỏ trống cả sheet thì dùng lộ trình có sẵn theo cấp độ."),
            ("title", "Tên lộ trình", 34, None),
            ("level", "Cấp độ", 9, "N5, N4, N3, N2 hoặc N1"),
            ("description", "Mô tả", 60, None),
            ("estimated_weeks", "Số tuần dự kiến", 15, None),
        ],
    ),
    "milestones": (
        "Chặng",
        [
            ("order_no", "Thứ tự chặng", 13, "Số thứ tự chặng trong lộ trình. N5: chặng 1, 2 là chữ cái, bài thường bắt đầu từ chặng 3."),
            ("title", "Tên chặng", 44, None),
            ("pass_ratio", "Ngưỡng qua chặng", 16, "Từ 0.6 đến 1. Bỏ trống là 0.8 (đúng 80% bài kiểm tra chặng)."),
        ],
    ),
    "lessons": (
        "Bài",
        [
            ("code", "Mã bài", 11, "Dạng N5_L01, N5_L02... Mã đã có thì cập nhật bài đó, chưa có thì tạo bài mới."),
            ("level", "Cấp độ", 9, "Bỏ trống thì lấy theo mã bài (N5_L01 là N5)."),
            ("milestone", "Thứ tự chặng", 13, "Bài thuộc chặng nào (số ở sheet Chặng)."),
            ("order_no", "Thứ tự trong chặng", 17, "Từ 1 đến 5 (mỗi chặng tối đa 5 bài)."),
            ("title", "Tên bài", 40, None),
            ("description", "Mô tả", 60, None),
            ("is_sample", "Bài học thử", 12, "Ghi 'có' nếu khách chưa đăng ký được học thử bài này."),
        ],
    ),
    "vocabulary": (
        "Từ vựng",
        [
            ("lesson", "Mã bài", 11, "Mã bài ở sheet Bài. Mỗi bài tối đa 20 từ."),
            ("word", "Từ", 14, "Viết như trong sách, ví dụ 学生"),
            ("furigana", "Cách đọc", 16, "Viết bằng hiragana/katakana, ví dụ がくせい"),
            ("han_viet", "Hán Việt", 14, None),
            ("meaning_vi", "Nghĩa", 30, None),
            ("example_ja", "Ví dụ tiếng Nhật", 36, None),
            ("example_vi", "Ví dụ tiếng Việt", 36, None),
        ],
    ),
    "kanji": (
        "Kanji",
        [
            ("lesson", "Mã bài", 11, "Mỗi bài tối đa 5 chữ."),
            ("character", "Chữ", 7, None),
            ("on_reading", "Âm On", 14, "Viết katakana, nhiều âm cách nhau bằng dấu 、"),
            ("kun_reading", "Âm Kun", 14, "Viết hiragana"),
            ("han_viet", "Hán Việt", 12, None),
            ("meaning_vi", "Nghĩa", 24, None),
            ("radical", "Bộ thủ", 8, None),
            ("stroke_count", "Số nét", 8, None),
            ("compounds", "Từ ghép", 50, "Mỗi từ ghi: chữ|cách đọc|nghĩa. Nhiều từ thì xuống dòng (Alt+Enter) hoặc cách nhau bằng dấu ;  Ví dụ: 日本人|にほんじん|người Nhật; 人口|じんこう|dân số"),
        ],
    ),
    "grammar": (
        "Ngữ pháp",
        [
            ("lesson", "Mã bài", 11, "Mỗi bài tối đa 3 mẫu, mỗi mẫu ít nhất 3 câu ví dụ."),
            ("pattern", "Mẫu", 22, "Ví dụ: N1 は N2 です"),
            ("meaning_vi", "Nghĩa", 26, None),
            ("usage", "Cách dùng", 44, None),
            ("notes", "Lưu ý", 36, None),
        ],
    ),
    "questions": (
        "Câu hỏi",
        [
            ("lesson", "Mã bài", 11, "Mỗi bài cần ít nhất 3 câu hỏi."),
            ("code", "Mã câu hỏi", 16, "Bỏ trống thì tự đánh số theo thứ tự trong bài (Q_N5_L01_001...). Khi sửa file đã xuất, giữ nguyên mã để cập nhật đúng câu cũ."),
            ("skill", "Kỹ năng", 11, "Từ vựng, Ngữ pháp, Kanji, Nghe hoặc Đọc"),
            ("jlpt_type", "Dạng câu", 16, "Bỏ trống là multiple_choice. Ví dụ: particle_choice, kanji_reading, star_order"),
            ("difficulty", "Độ khó", 8, "Từ 0 (dễ) đến 1 (khó). Bỏ trống là 0.5"),
            ("question_text", "Câu hỏi", 40, None),
            ("passage", "Đoạn đọc", 30, "Chỉ điền với câu đọc hiểu"),
            *[
                col
                for key in OPTION_KEYS
                for col in (
                    (key, f"Phương án {key}", 18, None),
                    (f"{key}_explain", f"Giải thích {key}", 34, "Vì sao phương án này đúng hoặc sai (bắt buộc, BR12)"),
                )
            ],
            ("correct_key", "Đáp án đúng", 11, "A, B, C hoặc D"),
            ("explanation", "Giải thích chung", 44, "Bắt buộc (BR12)"),
        ],
    ),
}
SHEET_ORDER = ["roadmap", "milestones", "lessons", "vocabulary", "kanji", "grammar", "questions"]
REQUIRED_HEADERS = {
    "milestones": ["order_no", "title"],
    "lessons": ["code", "milestone", "order_no", "title"],
    "vocabulary": ["lesson", "word", "furigana", "meaning_vi"],
    "kanji": ["lesson", "character", "meaning_vi"],
    "grammar": ["lesson", "pattern", "meaning_vi"],
    "questions": ["lesson", "skill", "question_text", *OPTION_KEYS, *[f"{k}_explain" for k in OPTION_KEYS], "correct_key", "explanation"],
}
YES = {"có", "co", "x", "yes", "y", "true", "1"}


def _norm(text) -> str:
    return re.sub(r"\s+", " ", str(text or "")).strip().lower()


def _text(value) -> str | None:
    """Ô Excel -> chuỗi đã bỏ khoảng trắng thừa; ô trống -> None. Số nguyên 10.0 -> "10"."""
    if value is None:
        return None
    if isinstance(value, bool):
        return "có" if value else None
    if isinstance(value, float) and value.is_integer():
        value = int(value)
    text = str(value).strip()
    return text or None


class _Issues:
    def __init__(self):
        self.items: list[dict] = []

    def add(self, sheet: str | None, row: int | None, message: str, lesson: str | None = None) -> None:
        self.items.append({"sheet": sheet, "row": row, "lesson": lesson, "message": message})


def _number(value, issues: _Issues, sheet: str, row: int, label: str, *, integer: bool, low: float, high: float):
    text = _text(value)
    if text is None:
        return None
    try:
        num = float(text.replace(",", "."))
    except ValueError:
        issues.add(sheet, row, f"{label} phải là số, đang ghi '{text}'")
        return None
    if integer and not num.is_integer():
        issues.add(sheet, row, f"{label} phải là số nguyên, đang ghi '{text}'")
        return None
    if not (low <= num <= high):
        shown = int(num) if num.is_integer() else num
        issues.add(sheet, row, f"{label} phải từ {low:g} đến {high:g}, đang ghi {shown}")
        return None
    return int(num) if integer else num


def _rows(wb, key: str, issues: _Issues):
    """Đọc một sheet thành các dòng {khoá: giá trị}, kèm số dòng trên Excel. Sheet không có thì trả về rỗng."""
    sheet_name, columns = COLUMNS[key]
    ws = next((wb[n] for n in wb.sheetnames if _norm(n) == _norm(sheet_name)), None)
    if ws is None:
        if key == "lessons":
            issues.add(sheet_name, None, "Thiếu sheet 'Bài'. Hãy tải file mẫu và điền theo khuôn.")
        return []
    by_header = {_norm(h): k for k, h, _, _ in columns}
    rows_iter = ws.iter_rows(values_only=True)
    header = next(rows_iter, None) or ()
    index: dict[int, str] = {}
    for i, cell in enumerate(header):
        name = _norm(cell)
        if name in by_header:
            index[i] = by_header[name]
        elif m := EXAMPLE_HEADER.match(name):
            index[i] = f"ex{m.group(1)}_{'ja' if m.group(2) == 'nhật' else 'vi'}"
    missing = [h for k, h, _, _ in columns if k in REQUIRED_HEADERS.get(key, []) and k not in index.values()]
    if missing:
        issues.add(sheet_name, 1, f"Thiếu cột: {', '.join(missing)}. Hàng đầu tiên phải là tiêu đề cột như file mẫu.")
        return []
    out = []
    for row_no, values in enumerate(rows_iter, start=2):
        row = {k: values[i] for i, k in index.items() if i < len(values)}
        if all(_text(v) is None for v in row.values()):
            continue
        out.append((row_no, row))
    return out


# ================================================================ đọc file
def parse_workbook(content: bytes) -> tuple[list[dict], list[dict]]:
    """Đọc file Excel. Trả về (danh sách bài theo dạng JSON seed, danh sách lỗi {sheet, row, lesson, message})."""
    issues = _Issues()
    if len(content) > MAX_FILE_BYTES:
        issues.add(None, None, "File quá lớn (tối đa 5 MB)")
        return [], issues.items
    try:
        wb = load_workbook(BytesIO(content), read_only=True, data_only=True)
    except Exception:
        issues.add(None, None, "Không đọc được file. Hãy lưu dưới dạng Excel (.xlsx) rồi tải lên lại.")
        return [], issues.items

    # Lộ trình (không bắt buộc)
    roadmap = None
    rm_sheet = COLUMNS["roadmap"][0]
    rm_rows = _rows(wb, "roadmap", issues)
    if len(rm_rows) > 1:
        issues.add(rm_sheet, rm_rows[1][0], "Sheet Lộ trình chỉ điền 1 dòng")
    if rm_rows:
        row_no, r = rm_rows[0]
        roadmap = {
            "code": (_text(r.get("code")) or "").upper(),
            "title": _text(r.get("title")),
            "level": (_text(r.get("level")) or "").upper(),
            "description": _text(r.get("description")),
            "estimated_weeks": _number(r.get("estimated_weeks"), issues, rm_sheet, row_no, "Số tuần dự kiến", integer=True, low=1, high=104),
        }
        if not roadmap["code"]:
            issues.add(rm_sheet, row_no, "Thiếu mã lộ trình")
        if not roadmap["title"] or len(roadmap["title"]) < 3:
            issues.add(rm_sheet, row_no, "Thiếu tên lộ trình (ít nhất 3 ký tự)")
        if roadmap["level"] not in LEVELS:
            issues.add(rm_sheet, row_no, "Cấp độ phải là N5, N4, N3, N2 hoặc N1")

    # Chặng
    ms_sheet = COLUMNS["milestones"][0]
    milestones: dict[int, dict] = {}
    for row_no, r in _rows(wb, "milestones", issues):
        order = _number(r.get("order_no"), issues, ms_sheet, row_no, "Thứ tự chặng", integer=True, low=1, high=200)
        title = _text(r.get("title"))
        ratio = _number(r.get("pass_ratio"), issues, ms_sheet, row_no, "Ngưỡng qua chặng", integer=False, low=0.6, high=1)
        if order is None:
            if _text(r.get("order_no")) is None:
                issues.add(ms_sheet, row_no, "Thiếu thứ tự chặng")
            continue
        if not title or len(title) < 2:
            issues.add(ms_sheet, row_no, "Thiếu tên chặng")
        if order in milestones:
            issues.add(ms_sheet, row_no, f"Chặng {order} bị ghi hai lần")
            continue
        milestones[order] = {"order_no": order, "title": title, "pass_ratio": ratio if ratio is not None else 0.8}

    # Bài
    ls_sheet = COLUMNS["lessons"][0]
    lessons: dict[str, dict] = {}
    for row_no, r in _rows(wb, "lessons", issues):
        code = (_text(r.get("code")) or "").upper()
        if not code:
            issues.add(ls_sheet, row_no, "Thiếu mã bài")
            continue
        if not LESSON_CODE.match(code):
            hint = " (bài chữ cái N5_K.. không nhập bằng Excel)" if re.match(r"^N\d_K", code) else ""
            issues.add(ls_sheet, row_no, f"Mã bài '{code}' sai dạng, phải như N5_L01{hint}", code)
            continue
        if code in lessons:
            issues.add(ls_sheet, row_no, f"Mã bài {code} bị ghi hai lần", code)
            continue
        level = (_text(r.get("level")) or code[:2]).upper()
        if level != code[:2]:
            issues.add(ls_sheet, row_no, f"Cấp độ {level} không khớp mã bài {code}", code)
        ms_order = _number(r.get("milestone"), issues, ls_sheet, row_no, "Thứ tự chặng", integer=True, low=1, high=200)
        if ms_order is None and _text(r.get("milestone")) is None:
            issues.add(ls_sheet, row_no, "Thiếu thứ tự chặng (bài thuộc chặng nào)", code)
        order_no = _number(r.get("order_no"), issues, ls_sheet, row_no, "Thứ tự trong chặng", integer=True, low=1, high=MAX_LESSONS_PER_MILESTONE)
        if order_no is None and _text(r.get("order_no")) is None:
            issues.add(ls_sheet, row_no, "Thiếu thứ tự trong chặng", code)
        title = _text(r.get("title"))
        if not title or not (3 <= len(title) <= 120):
            issues.add(ls_sheet, row_no, "Tên bài phải từ 3 đến 120 ký tự", code)
        ms = milestones.get(ms_order) if ms_order else None
        lessons[code] = {
            "_row": row_no,
            "milestone": {"order_no": ms_order, **({"title": ms["title"], "pass_ratio": ms["pass_ratio"]} if ms else {})},
            "lesson": {
                "code": code,
                "order_no": order_no,
                "title": title,
                "level": level,
                "description": _text(r.get("description")),
                "is_sample": _norm(r.get("is_sample")) in YES,
            },
            "vocabulary": [],
            "kanji": [],
            "grammar": [],
            "questions": [],
        }

    orphans: dict[tuple[str, str], list[int]] = {}  # (sheet, mã bài) -> các dòng ghi mã bài không có ở sheet Bài

    def owner(sheet: str, row_no: int, r: dict) -> dict | None:
        code = (_text(r.get("lesson")) or "").upper()
        if not code:
            issues.add(sheet, row_no, "Thiếu mã bài")
            return None
        if code not in lessons:
            orphans.setdefault((sheet, code), []).append(row_no)
            return None
        return lessons[code]

    def need(sheet: str, row_no: int, code: str, r: dict, fields: dict[str, str]) -> None:
        for key, label in fields.items():
            if _text(r.get(key)) is None:
                issues.add(sheet, row_no, f"Thiếu {label}", code)

    # Từ vựng
    sheet = COLUMNS["vocabulary"][0]
    for row_no, r in _rows(wb, "vocabulary", issues):
        if not (les := owner(sheet, row_no, r)):
            continue
        code = les["lesson"]["code"]
        need(sheet, row_no, code, r, {"word": "từ", "furigana": "cách đọc", "meaning_vi": "nghĩa"})
        les["vocabulary"].append(
            {"order_no": len(les["vocabulary"]) + 1, **{k: _text(r.get(k)) for k in ("word", "furigana", "han_viet", "meaning_vi", "example_ja", "example_vi")}}
        )

    # Kanji
    sheet = COLUMNS["kanji"][0]
    for row_no, r in _rows(wb, "kanji", issues):
        if not (les := owner(sheet, row_no, r)):
            continue
        code = les["lesson"]["code"]
        need(sheet, row_no, code, r, {"character": "chữ Kanji", "meaning_vi": "nghĩa"})
        char = _text(r.get("character"))
        if char and len(char) > 2:
            issues.add(sheet, row_no, f"Ô Chữ chỉ ghi 1 chữ Kanji, đang ghi '{char}'", code)
        compounds = []
        # Mỗi từ một dòng trong ô, hoặc cách nhau bằng dấu ; (dấu ; trong phần nghĩa vẫn giữ nguyên)
        for part in re.split(r"\n|;(?=[^;\n|]*\|)", _text(r.get("compounds")) or ""):
            if not part.strip():
                continue
            bits = [b.strip() for b in part.split("|")]
            if not bits[0] or len(bits) > 3:
                issues.add(sheet, row_no, f"Từ ghép '{part.strip()}' sai dạng, phải là chữ|cách đọc|nghĩa", code)
                continue
            bits += [""] * (3 - len(bits))
            compounds.append({"word": bits[0], "furigana": bits[1], "meaning_vi": bits[2]})
        les["kanji"].append(
            {
                "order_no": len(les["kanji"]) + 1,
                **{k: _text(r.get(k)) for k in ("character", "on_reading", "kun_reading", "han_viet", "meaning_vi", "radical")},
                "stroke_count": _number(r.get("stroke_count"), issues, sheet, row_no, "Số nét", integer=True, low=1, high=40),
                "compounds": compounds,
            }
        )

    # Ngữ pháp: các cặp cột "Ví dụ n tiếng Nhật" / "Ví dụ n tiếng Việt"
    sheet = COLUMNS["grammar"][0]
    for row_no, r in _rows(wb, "grammar", issues):
        if not (les := owner(sheet, row_no, r)):
            continue
        code = les["lesson"]["code"]
        need(sheet, row_no, code, r, {"pattern": "mẫu ngữ pháp", "meaning_vi": "nghĩa"})
        numbers = sorted({int(k[2:].split("_")[0]) for k in r if re.match(r"^ex\d+_", k)})
        examples = []
        for n in numbers:
            ja, vi = _text(r.get(f"ex{n}_ja")), _text(r.get(f"ex{n}_vi"))
            if ja and vi:
                examples.append({"ja": ja, "vi": vi})
            elif ja or vi:
                issues.add(sheet, row_no, f"Ví dụ {n} thiếu {'nghĩa tiếng Việt' if ja else 'câu tiếng Nhật'}", code)
        if len(examples) < MIN_EXAMPLES:
            issues.add(sheet, row_no, f"Mẫu ngữ pháp cần ít nhất {MIN_EXAMPLES} câu ví dụ song ngữ, đang có {len(examples)}", code)
        les["grammar"].append(
            {"order_no": len(les["grammar"]) + 1, **{k: _text(r.get(k)) for k in ("pattern", "meaning_vi", "usage", "notes")}, "examples": examples}
        )

    # Câu hỏi
    sheet = COLUMNS["questions"][0]
    seen_codes: dict[str, tuple[int, str]] = {}
    for row_no, r in _rows(wb, "questions", issues):
        if not (les := owner(sheet, row_no, r)):
            continue
        code = les["lesson"]["code"]
        need(sheet, row_no, code, r, {"question_text": "nội dung câu hỏi", "explanation": "giải thích chung (BR12)"})
        skill = SKILL_FROM_TEXT.get(_norm(r.get("skill")))
        if not skill:
            issues.add(sheet, row_no, "Kỹ năng phải là Từ vựng, Ngữ pháp, Kanji, Nghe hoặc Đọc", code)
        options = []
        for key in OPTION_KEYS:
            text, explain = _text(r.get(key)), _text(r.get(f"{key}_explain"))
            if not text:
                issues.add(sheet, row_no, f"Thiếu phương án {key}", code)
            if not explain:
                issues.add(sheet, row_no, f"Thiếu giải thích phương án {key} (BR12)", code)
            options.append({"key": key, "text": text, "explain": explain})
        correct = (_text(r.get("correct_key")) or "").upper()
        if correct not in OPTION_KEYS:
            issues.add(sheet, row_no, "Đáp án đúng phải là A, B, C hoặc D", code)
        q_code = _text(r.get("code")) or f"Q_{code}_{len(les['questions']) + 1:03d}"
        if q_code in seen_codes:
            first_row, _ = seen_codes[q_code]
            issues.add(sheet, row_no, f"Mã câu hỏi {q_code} trùng với dòng {first_row}", code)
        seen_codes[q_code] = (row_no, code)
        diff = _number(r.get("difficulty"), issues, sheet, row_no, "Độ khó", integer=False, low=0, high=1)
        les["questions"].append(
            {
                "code": q_code,
                "skill": skill,
                "jlpt_type": _text(r.get("jlpt_type")) or "multiple_choice",
                "difficulty": diff if diff is not None else 0.5,
                "question_text": _text(r.get("question_text")),
                "passage": _text(r.get("passage")),
                "options": options,
                "correct_key": correct,
                "explanation": _text(r.get("explanation")),
                "_row": row_no,
            }
        )

    # Một mã bài sai kéo theo nhiều dòng: gộp thành một lỗi mỗi sheet
    for (sheet, code), rows in orphans.items():
        where = f"dòng {rows[0]}" if len(rows) == 1 else f"{len(rows)} dòng ({_ranges(rows)})"
        issues.add(sheet, rows[0], f"Mã bài {code} không có trong sheet Bài (hoặc dòng bài đó đang lỗi): {where}", code)

    # Kiểm tra cấp bài: số lượng (BR08), đủ nội dung để gửi duyệt, tối đa 5 bài mỗi chặng trong file
    per_ms: dict[int, list[str]] = {}
    for code, les in lessons.items():
        row_no = les["_row"]
        for part, limit, label in (("vocabulary", MAX_VOCAB, "từ vựng"), ("kanji", MAX_KANJI, "chữ Kanji"), ("grammar", MAX_GRAMMAR, "mẫu ngữ pháp")):
            if len(les[part]) > limit:
                issues.add(COLUMNS[part][0], None, f"Bài {code} có {len(les[part])} {label}, tối đa {limit}", code)
        if not les["vocabulary"] and not les["grammar"]:
            issues.add(ls_sheet, row_no, f"Bài {code} chưa có từ vựng hay ngữ pháp nào", code)
        if len(les["questions"]) < MIN_QUESTIONS_PER_LESSON:
            issues.add(ls_sheet, row_no, f"Bài {code} cần ít nhất {MIN_QUESTIONS_PER_LESSON} câu hỏi, đang có {len(les['questions'])}", code)
        if les["milestone"]["order_no"]:
            per_ms.setdefault(les["milestone"]["order_no"], []).append(code)
    for order, codes in per_ms.items():
        if len(codes) > MAX_LESSONS_PER_MILESTONE:
            issues.add(ls_sheet, None, f"Chặng {order} có {len(codes)} bài ({', '.join(codes)}), tối đa {MAX_LESSONS_PER_MILESTONE}")

    # Cùng một lộ trình: các bài cùng cấp độ, khớp cấp độ của lộ trình
    levels = {les["lesson"]["level"] for les in lessons.values()}
    if roadmap and roadmap["level"] in LEVELS and levels - {roadmap["level"]}:
        issues.add(rm_sheet, None, f"Lộ trình {roadmap['level']} nhưng có bài cấp {', '.join(sorted(levels - {roadmap['level']}))}")
    elif not roadmap and len(levels) > 1:
        issues.add(ls_sheet, None, "Một file chỉ nhập bài của một cấp độ (một lộ trình)")

    ordered = sorted(lessons.values(), key=lambda d: (d["milestone"]["order_no"] or 0, d["lesson"]["order_no"] or 0, d["lesson"]["code"]))
    if ordered and roadmap:
        ordered[0]["roadmap"] = roadmap

    # Lưới an toàn: chạy thêm bộ kiểm tra của import_seed cho bài chưa có lỗi nào ở trên
    flagged = {i["lesson"] for i in issues.items if i["lesson"]}
    if not any(i["lesson"] is None for i in issues.items):
        for les in ordered:
            code = les["lesson"]["code"]
            if code not in flagged:
                for msg in validate(_clean(les), code):
                    issues.add(None, None, msg, code)
    return ordered, issues.items


def _ranges(rows: list[int]) -> str:
    """[5, 6, 7, 10] -> "5-7, 10"."""
    parts, start = [], rows[0]
    for prev, cur in zip(rows, rows[1:] + [None]):
        if cur is None or cur != prev + 1:  # hết một đoạn liên tiếp
            parts.append(str(start) if prev == start else f"{start}-{prev}")
            start = cur
    return ", ".join(parts)


def _clean(les: dict) -> dict:
    """Bỏ các khoá phụ (_row) trước khi kiểm tra hoặc nạp."""
    out = {k: v for k, v in les.items() if not k.startswith("_")}
    out["questions"] = [{k: v for k, v in q.items() if not k.startswith("_")} for q in les["questions"]]
    return out


# ================================================================ đối chiếu database
def plan_import(db, lessons: list[dict]) -> tuple[list[dict], list[dict]]:
    """So file với database. Trả về (tóm tắt từng bài kèm việc sẽ làm, lỗi)."""
    issues = _Issues()
    if not lessons:
        return [], issues.items
    roadmap_block = lessons[0].get("roadmap")
    rm_code = roadmap_block["code"] if roadmap_block else f"ROADMAP_{lessons[0]['lesson']['level']}"
    found = db.table("roadmaps").select("*").eq("code", rm_code).limit(1).execute().data
    roadmap = found[0] if found else None
    if not roadmap and not roadmap_block:
        issues.add(COLUMNS["roadmap"][0], None, f"Chưa có lộ trình {rm_code}: điền sheet Lộ trình để tạo")

    ms_by_order: dict[int, dict] = {}
    if roadmap:
        for m in db.table("milestones").select("*").eq("roadmap_id", roadmap["id"]).execute().data:
            ms_by_order[m["order_no"]] = m
    codes = [les["lesson"]["code"] for les in lessons]
    existing = {r["code"]: r for r in db.table("lessons").select("*").in_("code", codes).execute().data}

    summary = []
    for les in lessons:
        code = les["lesson"]["code"]
        order = les["milestone"]["order_no"]
        old = existing.get(code)
        if order not in ms_by_order and not les["milestone"].get("title"):
            issues.add(COLUMNS["lessons"][0], les.get("_row"), f"Chưa có chặng {order}: thêm chặng này vào sheet Chặng", code)
        action = "create"
        if old:
            if old.get("kind", "standard") != "standard":
                issues.add(COLUMNS["lessons"][0], les.get("_row"), f"{code} là bài chữ cái, không sửa bằng Excel", code)
            action = "skip" if old["status"] == "published" else "update"
        ms = ms_by_order.get(order)
        summary.append(
            {
                "code": code,
                "title": les["lesson"]["title"],
                "milestone_order": order,
                "milestone_title": les["milestone"].get("title") or (ms or {}).get("title"),
                "order_no": les["lesson"]["order_no"],
                "is_sample": les["lesson"]["is_sample"],
                "action": action,
                "current_status": old["status"] if old else None,
                "counts": {p: len(les[p]) for p in ("vocabulary", "kanji", "grammar", "questions")},
            }
        )

    # Mỗi chặng tối đa 5 bài: bài đang có trong chặng (không nằm trong file) + bài trong file xếp vào chặng đó
    moving = {s["code"]: s["milestone_order"] for s in summary if s["action"] != "skip"}
    for order in sorted({o for o in moving.values() if o}):
        ms = ms_by_order.get(order)
        staying = []
        if ms:
            rows = db.table("lessons").select("code,milestone_id").eq("milestone_id", ms["id"]).execute().data
            staying = [r["code"] for r in rows if r["code"] not in moving]
        incoming = [c for c, o in moving.items() if o == order]
        if len(staying) + len(incoming) > MAX_LESSONS_PER_MILESTONE:
            issues.add(
                COLUMNS["lessons"][0],
                None,
                f"Chặng {order} sẽ có {len(staying) + len(incoming)} bài (đang có {', '.join(staying) or 'không bài nào'}"
                f" + thêm {', '.join(incoming)}), tối đa {MAX_LESSONS_PER_MILESTONE}",
            )

    # Mã câu hỏi đang thuộc bài khác thì không ghi đè
    q_codes = [q["code"] for les in lessons for q in les["questions"]]
    if q_codes:
        lesson_ids = {r["id"]: r["code"] for r in existing.values()}
        for row in db.table("questions").select("code,lesson_id").in_("code", q_codes).execute().data:
            owner_code = lesson_ids.get(row.get("lesson_id"))
            les = next(les for les in lessons if any(q["code"] == row["code"] for q in les["questions"]))
            if owner_code != les["lesson"]["code"]:
                q = next(q for q in les["questions"] if q["code"] == row["code"])
                issues.add(COLUMNS["questions"][0], q.get("_row"), f"Mã câu hỏi {row['code']} đang thuộc bài khác, hãy đổi mã hoặc để trống", les["lesson"]["code"])
    return summary, issues.items


def preview(db, content: bytes) -> dict:
    lessons, issues = parse_workbook(content)
    summary, more = plan_import(db, lessons) if not issues else ([_brief(les) for les in lessons], [])
    issues += more
    return {"lessons": summary, "errors": issues, "ok": not issues and bool(lessons)}


def _brief(les: dict) -> dict:
    return {
        "code": les["lesson"]["code"],
        "title": les["lesson"]["title"],
        "milestone_order": les["milestone"]["order_no"],
        "milestone_title": les["milestone"].get("title"),
        "order_no": les["lesson"]["order_no"],
        "is_sample": les["lesson"]["is_sample"],
        "action": None,
        "current_status": None,
        "counts": {p: len(les[p]) for p in ("vocabulary", "kanji", "grammar", "questions")},
    }


def run_import(db, content: bytes, user_id: str) -> dict:
    """Nạp file vào hàng chờ duyệt. Có lỗi thì không nạp gì (trả về lỗi như khi xem trước)."""
    result = preview(db, content)
    if not result["ok"]:
        return {**result, "imported": [], "skipped": []}
    lessons, _ = parse_workbook(content)
    state: dict = {}
    imported, skipped = [], []
    for les in lessons:
        try:
            out = import_one(db, _clean(les), state, review=True, created_by=user_id)
        except Exception as exc:  # lỗi mạng giữa chừng: báo bài nào đã nạp, chạy lại file không bị trùng
            return {
                **result,
                "ok": False,
                "imported": imported,
                "skipped": skipped,
                "errors": [{"sheet": None, "row": None, "lesson": les["lesson"]["code"], "message": f"Lỗi khi nạp: {exc}. Các bài trước đã nạp xong, tải lại file để nạp tiếp."}],
            }
        (skipped if out["skipped"] else imported).append(out["code"])
    return {**result, "imported": imported, "skipped": skipped}


# ================================================================ ghi file
def build_workbook(roadmap: dict | None, milestones: list[dict], lessons: list[dict]) -> bytes:
    """Ghi file Excel theo khuôn. lessons theo dạng JSON seed (milestone, lesson, vocabulary, kanji, grammar, questions)."""
    wb = Workbook()
    guide = wb.active
    guide.title = "Hướng dẫn"
    _write_guide(guide)

    n_examples = max([TEMPLATE_EXAMPLE_COLUMNS] + [len(g.get("examples", [])) for les in lessons for g in les.get("grammar", [])])
    data: dict[str, list[list]] = {k: [] for k in SHEET_ORDER}
    if roadmap:
        data["roadmap"].append([roadmap.get(k) for k in ("code", "title", "level", "description", "estimated_weeks")])
    for m in milestones:
        data["milestones"].append([m["order_no"], m["title"], float(m.get("pass_ratio") or 0.8)])
    for les in lessons:
        ls = les["lesson"]
        code = ls["code"]
        data["lessons"].append(
            [code, ls["level"], les["milestone"]["order_no"], ls["order_no"], ls["title"], ls.get("description"), "có" if ls.get("is_sample") else None]
        )
        for v in les.get("vocabulary", []):
            data["vocabulary"].append([code, *[v.get(k) for k in ("word", "furigana", "han_viet", "meaning_vi", "example_ja", "example_vi")]])
        for k in les.get("kanji", []):
            compounds = "\n".join("|".join([c.get("word", ""), c.get("furigana", ""), c.get("meaning_vi", "")]).rstrip("|") for c in k.get("compounds") or [])
            data["kanji"].append(
                [code, *[k.get(f) for f in ("character", "on_reading", "kun_reading", "han_viet", "meaning_vi", "radical", "stroke_count")], compounds or None]
            )
        for g in les.get("grammar", []):
            ex = [x for e in g.get("examples", []) for x in (e.get("ja"), e.get("vi"))]
            data["grammar"].append([code, *[g.get(f) for f in ("pattern", "meaning_vi", "usage", "notes")], *ex])
        for q in les.get("questions", []):
            opts = {o["key"]: o for o in q.get("options", [])}
            data["questions"].append(
                [
                    code,
                    q.get("code"),
                    SKILL_LABELS.get(q.get("skill"), q.get("skill")),
                    q.get("jlpt_type"),
                    float(q["difficulty"]) if q.get("difficulty") is not None else None,
                    q.get("question_text"),
                    q.get("passage"),
                    *[x for key in OPTION_KEYS for x in (opts.get(key, {}).get("text"), opts.get(key, {}).get("explain"))],
                    q.get("correct_key"),
                    q.get("explanation"),
                ]
            )

    head_fill = PatternFill("solid", fgColor="1F3A5F")
    head_font = Font(bold=True, color="FFFFFF")
    for key in SHEET_ORDER:
        name, columns = COLUMNS[key]
        columns = list(columns)
        if key == "grammar":
            for n in range(1, n_examples + 1):
                note = f"Mỗi mẫu cần ít nhất {MIN_EXAMPLES} ví dụ. Cần thêm thì chèn cột 'Ví dụ {n_examples + 1} tiếng Nhật' / '... tiếng Việt'." if n == 1 else None
                columns += [(f"ex{n}_ja", f"Ví dụ {n} tiếng Nhật", 34, note), (f"ex{n}_vi", f"Ví dụ {n} tiếng Việt", 34, None)]
        ws = wb.create_sheet(name)
        for col, (_, header, width, note) in enumerate(columns, start=1):
            cell = ws.cell(row=1, column=col, value=header)
            cell.fill, cell.font = head_fill, head_font
            cell.alignment = Alignment(vertical="center", wrap_text=True)
            if note:
                cell.comment = Comment(note, "Ekigo")
            ws.column_dimensions[get_column_letter(col)].width = width
        ws.freeze_panes = "B2" if key not in ("roadmap", "milestones") else "A2"
        ws.row_dimensions[1].height = 30
        for row in data[key]:
            ws.append(row)
        for row in ws.iter_rows(min_row=2):
            for cell in row:
                cell.alignment = Alignment(vertical="top", wrap_text=True)
        _add_dropdowns(ws, key, columns)
    out = BytesIO()
    wb.save(out)
    return out.getvalue()


def _add_dropdowns(ws, key: str, columns: list) -> None:
    def col_of(k: str) -> str:
        return get_column_letter(next(i for i, c in enumerate(columns, 1) if c[0] == k))

    lists = {
        "questions": {"skill": list(SKILL_LABELS.values()), "correct_key": list(OPTION_KEYS)},
        "lessons": {"level": sorted(LEVELS, reverse=True), "is_sample": ["có"]},
        "roadmap": {"level": sorted(LEVELS, reverse=True)},
    }.get(key, {})
    for k, values in lists.items():
        dv = DataValidation(type="list", formula1='"' + ",".join(values) + '"', allow_blank=True, showErrorMessage=True)
        dv.error = "Chọn một giá trị trong danh sách"
        ws.add_data_validation(dv)
        dv.add(f"{col_of(k)}2:{col_of(k)}2000")


def _write_guide(ws) -> None:
    lines = [
        ("Mẫu nhập bài học Ekigo", True),
        ("", False),
        ("Cách dùng", True),
        ("1. Mỗi sheet là một phần của bài: Lộ trình, Chặng, Bài, Từ vựng, Kanji, Ngữ pháp, Câu hỏi. Hàng 1 là tiêu đề, đừng đổi tên tiêu đề.", False),
        ("2. Sheet Bài: mỗi dòng một bài. Các sheet Từ vựng, Kanji, Ngữ pháp, Câu hỏi ghi 'Mã bài' ở cột đầu để biết dòng đó thuộc bài nào.", False),
        ("3. Rê chuột vào ô tiêu đề có tam giác đỏ để xem hướng dẫn của cột đó.", False),
        ("4. Lưu file (.xlsx), vào Quản trị > Nhập từ Excel, chọn file và bấm Kiểm tra. Có lỗi thì sửa đúng sheet, đúng dòng được báo rồi tải lại.", False),
        ("5. Không có lỗi thì bấm Nhập: các bài vào hàng Chờ duyệt. Một người khác vào Kiểm duyệt để duyệt rồi xuất bản thì học viên mới thấy.", False),
        ("", False),
        ("Quy tắc (BR08, BR12)", True),
        (f"- Mỗi chặng tối đa {MAX_LESSONS_PER_MILESTONE} bài. Mỗi bài tối đa {MAX_VOCAB} từ vựng, {MAX_KANJI} chữ Kanji, {MAX_GRAMMAR} mẫu ngữ pháp.", False),
        (f"- Mỗi mẫu ngữ pháp ít nhất {MIN_EXAMPLES} câu ví dụ song ngữ. Mỗi bài ít nhất {MIN_QUESTIONS_PER_LESSON} câu hỏi.", False),
        ("- Câu hỏi có đủ 4 phương án A, B, C, D; mỗi phương án có giải thích; có đáp án đúng và giải thích chung.", False),
        ("", False),
        ("Nhập lại, sửa bài", True),
        ("- Mã bài đã có thì cập nhật bài đó (từ vựng, Kanji, ngữ pháp của bài được thay bằng nội dung trong file), chưa có thì tạo bài mới.", False),
        ("- Bài đã xuất bản được giữ nguyên. Muốn sửa bài đã xuất bản: ẩn bài ở trang Bài học trước rồi nhập lại.", False),
        ("- Cách nhanh nhất để có file mẫu đã điền sẵn: Quản trị > Nhập từ Excel > Xuất bài đang có. Sửa trên file đó rồi nhập lại, giữ nguyên mã bài và mã câu hỏi.", False),
        ("- Ở N5, chặng 1 và 2 là chữ cái Hiragana, Katakana (soạn sẵn trong ứng dụng, không nhập bằng Excel). Bài thường bắt đầu từ chặng 3.", False),
    ]
    ws.column_dimensions["A"].width = 110
    for i, (text, bold) in enumerate(lines, start=1):
        cell = ws.cell(row=i, column=1, value=text)
        cell.font = Font(bold=bold, size=14 if i == 1 else 11)
        cell.alignment = Alignment(wrap_text=True, vertical="top")


def template_workbook() -> bytes:
    return build_workbook(None, [], [])


def seed_to_workbook(files: list[dict]) -> bytes:
    """Gom các file JSON seed (backend/db/seed) thành một file Excel."""
    roadmap = next((f["roadmap"] for f in files if f.get("roadmap")), None)
    milestones = [f["milestone"] for f in files if f["milestone"].get("title")]
    return build_workbook(roadmap, milestones, files)


def export_workbook(db, roadmap_code: str) -> bytes | None:
    """Xuất các bài thường (không gồm bài chữ cái) của một lộ trình, mọi trạng thái, kèm câu hỏi chưa lưu trữ."""
    found = db.table("roadmaps").select("*").eq("code", roadmap_code).limit(1).execute().data
    if not found:
        return None
    roadmap = found[0]
    milestones = sorted(db.table("milestones").select("*").eq("roadmap_id", roadmap["id"]).execute().data, key=lambda m: m["order_no"])
    by_id = {m["id"]: m for m in milestones}
    rows = db.table("lessons").select("*").in_("milestone_id", list(by_id)).execute().data if by_id else []
    lessons = [l for l in rows if l.get("kind", "standard") == "standard"]
    # Bỏ chặng chữ cái (chỉ có bài kana); chặng trống vẫn xuất để thêm bài vào
    kana_ms = {l["milestone_id"] for l in rows if l.get("kind") == "kana"} - {l["milestone_id"] for l in lessons}
    milestones = [m for m in milestones if m["id"] not in kana_ms]
    ids = [l["id"] for l in lessons]

    def children(table: str) -> dict[str, list[dict]]:
        out: dict[str, list[dict]] = {}
        if ids:
            for r in db.table(table).select("*").in_("lesson_id", ids).execute().data:
                out.setdefault(r["lesson_id"], []).append(r)
        for rows in out.values():
            rows.sort(key=lambda r: (r.get("order_no") or 0, r.get("code") or ""))
        return out

    vocab, kanji, grammar, questions = children("vocabulary"), children("kanji"), children("grammar_points"), children("questions")
    lessons.sort(key=lambda l: (by_id[l["milestone_id"]]["order_no"], l["order_no"], l["code"]))
    data = [
        {
            "milestone": {"order_no": by_id[l["milestone_id"]]["order_no"]},
            "lesson": l,
            "vocabulary": vocab.get(l["id"], []),
            "kanji": kanji.get(l["id"], []),
            "grammar": grammar.get(l["id"], []),
            "questions": [q for q in questions.get(l["id"], []) if q.get("status") != "archived"],
        }
        for l in lessons
    ]
    return build_workbook(roadmap, milestones, data)
