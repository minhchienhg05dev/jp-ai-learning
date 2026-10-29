"""Nạp dữ liệu mẫu (file JSON trong backend/db/seed/) vào Supabase.

Phụ trách: Chiến. Sơn soạn file JSON, Chiến nạp.

Cách chạy (đứng ở thư mục backend, đã bật .venv và điền .env):

    python -m scripts.import_seed --check     # chỉ kiểm tra file JSON, không ghi gì vào database
    python -m scripts.import_seed             # kiểm tra rồi nạp tất cả file n5_l*.json
    python -m scripts.import_seed n5_l02.json # chỉ nạp một file

Chạy lại bao nhiêu lần cũng an toàn: script dùng "upsert" (có rồi thì cập nhật, chưa có thì thêm),
riêng từ vựng / Kanji / ngữ pháp của một bài được xoá đi nạp lại để khớp đúng file JSON.

Quy tắc kiểm tra lấy từ backend/db/seed/README.md (báo cáo mục 4.6, BR08, BR12).
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

SEED_DIR = Path(__file__).resolve().parent.parent / "db" / "seed"

MAX_LESSONS_PER_MILESTONE = 5  # BR08
MAX_VOCAB = 20
MAX_KANJI = 5
MAX_GRAMMAR = 3
MIN_GRAMMAR_EXAMPLES = 3
OPTION_KEYS = ["A", "B", "C", "D"]
LEVELS = {"N5", "N4", "N3", "N2", "N1"}
SKILLS = {"vocabulary", "grammar", "kanji", "listening", "reading"}


# ---------------------------------------------------------------------------
# 1. Kiểm tra file JSON (không cần database)
# ---------------------------------------------------------------------------
def _blank(value: Any) -> bool:
    return value is None or (isinstance(value, str) and not value.strip())


def validate_seed(data: dict, name: str = "file") -> list[str]:
    """Trả về danh sách lỗi (tiếng Việt). Danh sách rỗng nghĩa là file hợp lệ."""
    errors: list[str] = []

    def err(msg: str) -> None:
        errors.append(f"[{name}] {msg}")

    # --- lesson ---
    lesson = data.get("lesson")
    if not isinstance(lesson, dict):
        err("thiếu khối 'lesson'")
        return errors
    for field in ("code", "title", "level"):
        if _blank(lesson.get(field)):
            err(f"lesson.{field} đang trống")
    if lesson.get("level") not in LEVELS:
        err(f"lesson.level phải là một trong {sorted(LEVELS)}")
    if not isinstance(lesson.get("order_no"), int):
        err("lesson.order_no phải là số nguyên (thứ tự bài trong chặng)")

    # --- milestone / roadmap ---
    milestone = data.get("milestone")
    if not isinstance(milestone, dict) or not isinstance(milestone.get("order_no"), int):
        err("thiếu 'milestone.order_no' (bài thuộc chặng số mấy)")
    elif "pass_ratio" in milestone and not (0.6 <= float(milestone["pass_ratio"]) <= 1):
        err("milestone.pass_ratio phải nằm trong khoảng 0.6 đến 1 (BR07)")
    roadmap = data.get("roadmap")
    if roadmap is not None:
        for field in ("code", "title", "level"):
            if _blank(roadmap.get(field)):
                err(f"roadmap.{field} đang trống")

    # --- từ vựng ---
    vocab = data.get("vocabulary", [])
    if len(vocab) > MAX_VOCAB:
        err(f"có {len(vocab)} từ vựng, tối đa {MAX_VOCAB} từ/bài")
    for i, v in enumerate(vocab, 1):
        for field in ("word", "furigana", "meaning_vi"):
            if _blank(v.get(field)):
                err(f"vocabulary #{i}: thiếu '{field}'")
    _check_order(vocab, "vocabulary", err)

    # --- Kanji ---
    kanji = data.get("kanji", [])
    if len(kanji) > MAX_KANJI:
        err(f"có {len(kanji)} chữ Kanji, tối đa {MAX_KANJI} chữ/bài")
    for i, k in enumerate(kanji, 1):
        if _blank(k.get("character")) or len(k["character"]) != 1:
            err(f"kanji #{i}: 'character' phải đúng 1 ký tự")
        if _blank(k.get("meaning_vi")):
            err(f"kanji #{i}: thiếu 'meaning_vi'")
    _check_order(kanji, "kanji", err)

    # --- ngữ pháp ---
    grammar = data.get("grammar", [])
    if len(grammar) > MAX_GRAMMAR:
        err(f"có {len(grammar)} mẫu ngữ pháp, tối đa {MAX_GRAMMAR} mẫu/bài")
    for i, g in enumerate(grammar, 1):
        if _blank(g.get("pattern")) or _blank(g.get("meaning_vi")):
            err(f"grammar #{i}: thiếu 'pattern' hoặc 'meaning_vi'")
        examples = g.get("examples", [])
        if len(examples) < MIN_GRAMMAR_EXAMPLES:
            err(f"grammar #{i}: chỉ có {len(examples)} câu ví dụ, cần ít nhất {MIN_GRAMMAR_EXAMPLES}")
        for j, ex in enumerate(examples, 1):
            if _blank(ex.get("ja")) or _blank(ex.get("vi")):
                err(f"grammar #{i}, ví dụ #{j}: cần đủ 'ja' và 'vi' (song ngữ)")
    _check_order(grammar, "grammar", err)

    # --- câu hỏi ---
    seen_codes: set[str] = set()
    for i, q in enumerate(data.get("questions", []), 1):
        label = q.get("code") or f"#{i}"
        if _blank(q.get("code")):
            err(f"question #{i}: thiếu 'code'")
        elif q["code"] in seen_codes:
            err(f"question {label}: trùng mã với câu khác trong file")
        seen_codes.add(q.get("code", ""))
        if q.get("skill") not in SKILLS:
            err(f"question {label}: 'skill' phải là một trong {sorted(SKILLS)}")
        if _blank(q.get("jlpt_type")) or _blank(q.get("question_text")):
            err(f"question {label}: thiếu 'jlpt_type' hoặc 'question_text'")
        if _blank(q.get("explanation")):
            err(f"question {label}: bắt buộc có 'explanation' (BR12)")
        options = q.get("options", [])
        if [o.get("key") for o in options] != OPTION_KEYS:
            err(f"question {label}: phải có đúng 4 phương án với key A, B, C, D theo thứ tự")
        for o in options:
            if _blank(o.get("text")) or _blank(o.get("explain")):
                err(f"question {label}: phương án {o.get('key')} thiếu 'text' hoặc 'explain' (BR12)")
        if q.get("correct_key") not in OPTION_KEYS:
            err(f"question {label}: 'correct_key' phải là A, B, C hoặc D")
        difficulty = q.get("difficulty", 0.5)
        if not (0 <= float(difficulty) <= 1):
            err(f"question {label}: 'difficulty' phải trong khoảng 0 đến 1")
    return errors


def _check_order(items: list[dict], label: str, err) -> None:
    orders = [it.get("order_no") for it in items]
    if orders != list(range(1, len(items) + 1)):
        err(f"{label}: 'order_no' phải là 1, 2, 3... liên tiếp, không trùng (đang là {orders})")


def validate_all(files: dict[str, dict]) -> list[str]:
    """Kiểm tra từng file và kiểm tra chéo giữa các file (trùng mã bài, quá 5 bài/chặng)."""
    errors: list[str] = []
    lesson_codes: dict[str, str] = {}
    per_milestone: dict[int, list[str]] = {}
    for name, data in files.items():
        errors += validate_seed(data, name)
        lesson = data.get("lesson") or {}
        code = lesson.get("code")
        if code:
            if code in lesson_codes:
                errors.append(f"[{name}] trùng mã bài {code} với file {lesson_codes[code]}")
            lesson_codes[code] = name
        ms = (data.get("milestone") or {}).get("order_no")
        if isinstance(ms, int) and code:
            per_milestone.setdefault(ms, []).append(code)
    for ms, codes in per_milestone.items():
        if len(codes) > MAX_LESSONS_PER_MILESTONE:
            errors.append(f"chặng {ms} có {len(codes)} bài, tối đa {MAX_LESSONS_PER_MILESTONE} bài/chặng (BR08)")
    return errors


# ---------------------------------------------------------------------------
# 2. Ghi vào Supabase
# ---------------------------------------------------------------------------
def _upsert_one(client, table: str, row: dict, on_conflict: str) -> dict:
    res = client.table(table).upsert(row, on_conflict=on_conflict).execute()
    if not res.data:
        raise RuntimeError(f"Ghi bảng {table} không trả về dữ liệu: {row}")
    return res.data[0]


def import_file(client, data: dict) -> dict[str, int]:
    """Nạp một file JSON. Trả về số dòng đã ghi cho từng bảng."""
    counts = {"vocabulary": 0, "kanji": 0, "grammar_points": 0, "questions": 0}
    lesson = data["lesson"]
    ms_data = data["milestone"]

    # --- lộ trình: chỉ file đầu tiên của lộ trình có khối "roadmap" ---
    roadmap_id = None
    if data.get("roadmap"):
        r = data["roadmap"]
        row = _upsert_one(
            client,
            "roadmaps",
            {
                "code": r["code"],
                "title": r["title"],
                "level": r["level"],
                "description": r.get("description"),
                "estimated_weeks": r.get("estimated_weeks"),
                "status": "published",
            },
            "code",
        )
        roadmap_id = row["id"]
    else:
        # file sau không ghi roadmap: dùng lộ trình cùng cấp độ đã có trong database
        found = (
            client.table("roadmaps")
            .select("id")
            .eq("level", lesson["level"])
            .eq("status", "published")
            .limit(1)
            .execute()
        )
        if not found.data:
            raise RuntimeError(
                f"Chưa có lộ trình {lesson['level']} trong database. Hãy nạp file đầu tiên (n5_l01.json) trước."
            )
        roadmap_id = found.data[0]["id"]

    # --- chặng ---
    ms_row = {"roadmap_id": roadmap_id, "order_no": ms_data["order_no"]}
    existing = (
        client.table("milestones")
        .select("id,title,pass_ratio")
        .eq("roadmap_id", roadmap_id)
        .eq("order_no", ms_data["order_no"])
        .execute()
    )
    if ms_data.get("title"):
        ms_row["title"] = ms_data["title"]
        ms_row["pass_ratio"] = ms_data.get("pass_ratio", 0.8)
    elif existing.data:
        ms_row["title"] = existing.data[0]["title"]
    else:
        raise RuntimeError(f"Chặng {ms_data['order_no']} chưa có trong database: file này cần ghi đủ 'milestone.title'.")
    milestone = _upsert_one(client, "milestones", ms_row, "roadmap_id,order_no")

    # --- bài học ---
    lesson_row = _upsert_one(
        client,
        "lessons",
        {
            "code": lesson["code"],
            "milestone_id": milestone["id"],
            "order_no": lesson["order_no"],
            "title": lesson["title"],
            "level": lesson["level"],
            "description": lesson.get("description"),
            "is_sample": bool(lesson.get("is_sample", False)),
            "status": "published",
        },
        "code",
    )
    lesson_id = lesson_row["id"]

    # --- từ vựng, Kanji, ngữ pháp: xoá bản cũ của bài rồi nạp lại ---
    for table in ("vocabulary", "kanji", "grammar_points"):
        client.table(table).delete().eq("lesson_id", lesson_id).execute()

    if data.get("vocabulary"):
        rows = [
            {
                "lesson_id": lesson_id,
                "order_no": v["order_no"],
                "word": v["word"],
                "furigana": v["furigana"],
                "han_viet": v.get("han_viet"),
                "meaning_vi": v["meaning_vi"],
                "example_ja": v.get("example_ja"),
                "example_vi": v.get("example_vi"),
                "audio_url": v.get("audio_url"),
            }
            for v in data["vocabulary"]
        ]
        client.table("vocabulary").insert(rows).execute()
        counts["vocabulary"] = len(rows)

    if data.get("kanji"):
        rows = [
            {
                "lesson_id": lesson_id,
                "order_no": k["order_no"],
                "character": k["character"],
                "on_reading": k.get("on_reading"),
                "kun_reading": k.get("kun_reading"),
                "han_viet": k.get("han_viet"),
                "meaning_vi": k["meaning_vi"],
                "radical": k.get("radical"),
                "stroke_count": k.get("stroke_count"),
                "stroke_data": k.get("stroke_data"),
                "compounds": k.get("compounds", []),
                "mnemonic": k.get("mnemonic"),
            }
            for k in data["kanji"]
        ]
        client.table("kanji").insert(rows).execute()
        counts["kanji"] = len(rows)

    if data.get("grammar"):
        rows = [
            {
                "lesson_id": lesson_id,
                "order_no": g["order_no"],
                "pattern": g["pattern"],
                "meaning_vi": g["meaning_vi"],
                "usage": g.get("usage"),
                "notes": g.get("notes"),
                "examples": g.get("examples", []),
            }
            for g in data["grammar"]
        ]
        client.table("grammar_points").insert(rows).execute()
        counts["grammar_points"] = len(rows)

    # --- câu hỏi: upsert theo mã câu (giữ nguyên id nên lịch sử làm bài không bị mất) ---
    for q in data.get("questions", []):
        _upsert_one(
            client,
            "questions",
            {
                "code": q["code"],
                "lesson_id": lesson_id,
                "level": lesson["level"],
                "skill": q["skill"],
                "jlpt_type": q["jlpt_type"],
                "difficulty": q.get("difficulty", 0.5),
                "question_text": q["question_text"],
                "passage": q.get("passage"),
                "audio_url": q.get("audio_url"),
                "options": q["options"],
                "correct_key": q["correct_key"],
                "explanation": q["explanation"],
                "status": "published",
            },
            "code",
        )
        counts["questions"] += 1
    return counts


# ---------------------------------------------------------------------------
# 3. Dòng lệnh
# ---------------------------------------------------------------------------
def load_files(names: list[str]) -> dict[str, dict]:
    paths = [SEED_DIR / n for n in names] if names else sorted(SEED_DIR.glob("n*_l*.json"))
    files: dict[str, dict] = {}
    for p in paths:
        if not p.exists():
            sys.exit(f"Không tìm thấy file {p}")
        try:
            files[p.name] = json.loads(p.read_text(encoding="utf-8"))
        except json.JSONDecodeError as exc:
            sys.exit(f"File {p.name} không phải JSON hợp lệ: {exc}")
    if not files:
        sys.exit(f"Không có file seed nào trong {SEED_DIR}")
    return files


def main() -> None:
    parser = argparse.ArgumentParser(description="Nạp dữ liệu mẫu vào Supabase")
    parser.add_argument("files", nargs="*", help="Tên file trong db/seed (bỏ trống = tất cả file n*_l*.json)")
    parser.add_argument("--check", action="store_true", help="Chỉ kiểm tra file, không ghi database")
    args = parser.parse_args()

    files = load_files(args.files)
    errors = validate_all(files)
    if errors:
        print("File dữ liệu chưa hợp lệ, chưa ghi gì vào database:\n")
        for e in errors:
            print("  -", e)
        sys.exit(1)
    print(f"Đã kiểm tra {len(files)} file: hợp lệ ({', '.join(files)})")
    if args.check:
        return

    # import muộn để --check chạy được cả khi chưa cấu hình .env
    from app.core.supabase import get_admin_client

    client = get_admin_client()
    # file có khối "roadmap" phải nạp trước các file không có
    ordered = sorted(files.items(), key=lambda kv: (0 if kv[1].get("roadmap") else 1, kv[0]))
    for name, data in ordered:
        counts = import_file(client, data)
        detail = ", ".join(f"{v} {k}" for k, v in counts.items() if v)
        print(f"  {name}: đã nạp bài {data['lesson']['code']} ({detail})")
    print("Xong. Mở Supabase > Table Editor để xem dữ liệu.")


if __name__ == "__main__":
    main()
