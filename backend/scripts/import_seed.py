"""Nạp dữ liệu mẫu (JSON trong backend/db/seed/) vào Supabase.

Phụ trách: Chiến. Chạy ở thư mục `backend`, đã bật `.venv`.

    python -m scripts.import_seed --check            # chỉ kiểm tra file JSON, không cần .env (Sơn dùng được)
    python -m scripts.import_seed                    # kiểm tra rồi nạp tất cả file n*_l*.json
    python -m scripts.import_seed n5_l02.json        # chỉ nạp một file
    python -m scripts.import_seed --review           # nạp bài ở trạng thái Chờ duyệt (đi qua kiểm duyệt bốn mắt)
    python -m scripts.import_seed --review --level N4   # chỉ nạp các file của một cấp độ (n4_l*.json)
    python -m scripts.import_seed --to-excel bai_n5.xlsx   # gom các file JSON thành một file Excel theo mẫu nhập bài

Mặc định bài và câu hỏi được nạp ở trạng thái Đã xuất bản. Với --review, bài và câu hỏi vào hàng chờ ở trang
Quản trị > Kiểm duyệt; người kiểm duyệt bấm Duyệt rồi Xuất bản thì học viên mới thấy. Bài đã xuất bản sẽ được
bỏ qua (không bị ghi đè hay đưa về chờ duyệt).

Chạy lại nhiều lần không bị trùng: roadmap / chặng / bài / câu hỏi được "upsert" (có rồi thì cập nhật,
chưa có thì thêm), còn từ vựng / Kanji / ngữ pháp của một bài được xoá rồi ghi lại theo file.

Quy tắc kiểm tra lấy từ backend/db/seed/README.md (báo cáo mục 4.6, BR08, BR12).
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

SEED_DIR = Path(__file__).resolve().parent.parent / "db" / "seed"

LEVELS = {"N5", "N4", "N3", "N2", "N1"}
SKILLS = {"vocabulary", "grammar", "kanji", "listening", "reading"}
MAX_VOCAB, MAX_KANJI, MAX_GRAMMAR = 20, 5, 3


# --------------------------------------------------------------------------- kiểm tra file
def validate(data: dict, name: str) -> list[str]:
    """Trả về danh sách lỗi (rỗng nghĩa là file hợp lệ)."""
    errors: list[str] = []

    def err(msg: str) -> None:
        errors.append(f"{name}: {msg}")

    lesson = data.get("lesson")
    if not isinstance(lesson, dict):
        err("thiếu khối 'lesson'")
        return errors
    for key in ("code", "order_no", "title", "level"):
        if not lesson.get(key):
            err(f"lesson thiếu '{key}'")
    if lesson.get("level") not in LEVELS:
        err(f"lesson.level phải là một trong {sorted(LEVELS)}")

    ms = data.get("milestone")
    if not isinstance(ms, dict) or "order_no" not in ms:
        err("thiếu milestone.order_no (bài thuộc chặng nào)")
    elif "pass_ratio" in ms and not (0.6 <= float(ms["pass_ratio"]) <= 1):
        err("milestone.pass_ratio phải từ 0.6 đến 1")

    vocab = data.get("vocabulary", [])
    if len(vocab) > MAX_VOCAB:
        err(f"tối đa {MAX_VOCAB} từ vựng/bài, đang có {len(vocab)}")
    for i, v in enumerate(vocab, 1):
        for key in ("word", "furigana", "meaning_vi"):
            if not v.get(key):
                err(f"từ vựng #{i} thiếu '{key}'")

    kanji = data.get("kanji", [])
    if len(kanji) > MAX_KANJI:
        err(f"tối đa {MAX_KANJI} chữ Kanji/bài, đang có {len(kanji)}")
    for i, k in enumerate(kanji, 1):
        for key in ("character", "meaning_vi"):
            if not k.get(key):
                err(f"Kanji #{i} thiếu '{key}'")

    grammar = data.get("grammar", [])
    if len(grammar) > MAX_GRAMMAR:
        err(f"tối đa {MAX_GRAMMAR} mẫu ngữ pháp/bài, đang có {len(grammar)}")
    for i, g in enumerate(grammar, 1):
        for key in ("pattern", "meaning_vi"):
            if not g.get(key):
                err(f"ngữ pháp #{i} thiếu '{key}'")
        if len(g.get("examples", [])) < 3:
            err(f"ngữ pháp #{i} cần ít nhất 3 câu ví dụ song ngữ")

    seen_codes: set[str] = set()
    for i, q in enumerate(data.get("questions", []), 1):
        label = q.get("code") or f"#{i}"
        if not q.get("code"):
            err(f"câu hỏi #{i} thiếu 'code'")
        elif q["code"] in seen_codes:
            err(f"câu hỏi {label} bị trùng code trong file")
        seen_codes.add(q.get("code", ""))
        if q.get("skill") not in SKILLS:
            err(f"câu hỏi {label}: skill phải là một trong {sorted(SKILLS)}")
        if not q.get("question_text"):
            err(f"câu hỏi {label} thiếu 'question_text'")
        if not str(q.get("explanation", "")).strip():
            err(f"câu hỏi {label} thiếu 'explanation' (BR12: bắt buộc có giải thích)")
        options = q.get("options", [])
        if len(options) != 4:
            err(f"câu hỏi {label} phải có đúng 4 phương án, đang có {len(options)}")
        keys = [o.get("key") for o in options]
        if len(set(keys)) != len(keys):
            err(f"câu hỏi {label}: các key phương án bị trùng")
        if q.get("correct_key") not in keys:
            err(f"câu hỏi {label}: correct_key '{q.get('correct_key')}' không nằm trong các phương án")
        for o in options:
            if not o.get("text") or not str(o.get("explain", "")).strip():
                err(f"câu hỏi {label}: phương án {o.get('key')} thiếu 'text' hoặc 'explain'")
        diff = q.get("difficulty", 0.5)
        if not (0 <= diff <= 1):
            err(f"câu hỏi {label}: difficulty phải từ 0 đến 1")
    return errors


# --------------------------------------------------------------------------- nạp vào Supabase
def _one(result) -> dict:
    """Lấy dòng đầu tiên của kết quả upsert/insert."""
    return result.data[0]


def import_one(db, data: dict, state: dict, review: bool = False, created_by: str | None = None) -> dict:
    """Nạp một file bài học. `state` giữ roadmap của file trước (file sau có thể không ghi lại roadmap).
    review=True: bài và câu hỏi ở trạng thái Chờ duyệt; bài đã xuất bản thì bỏ qua.
    created_by: người nhập (trang Nhập từ Excel ghi lại để người đó không tự duyệt bài của mình, BR13).
    Trả về {code, skipped, vocabulary, kanji, grammar, questions}."""
    lesson = data["lesson"]
    level = lesson["level"]
    status = "pending_review" if review else "published"


    # 1. Lộ trình: file đầu của chặng có khối 'roadmap'; file sau dùng lại lộ trình đã nạp.
    rm = data.get("roadmap")
    if rm:
        roadmap = _one(
            db.table("roadmaps")
            .upsert(
                {
                    "code": rm["code"],
                    "title": rm["title"],
                    "level": rm["level"],
                    "description": rm.get("description"),
                    "estimated_weeks": rm.get("estimated_weeks"),
                    "status": "published",
                },
                on_conflict="code",
            )
            .execute()
        )
        state["roadmap"] = roadmap
    elif "roadmap" not in state or state["roadmap"].get("level") != level:
        # chưa có lộ trình, hoặc lộ trình nhớ từ file trước thuộc cấp độ khác (ví dụ nạp N4 rồi tới N5)
        code = f"ROADMAP_{level}"
        found = db.table("roadmaps").select("*").eq("code", code).limit(1).execute().data
        if not found:
            raise RuntimeError(f"Chưa có lộ trình {code}: nạp file có khối 'roadmap' (ví dụ n5_l01.json) trước")
        state["roadmap"] = found[0]
    roadmap = state["roadmap"]

    # 2. Chặng: khoá là (roadmap_id, order_no). Có 'title' thì tạo/cập nhật, không thì tìm chặng đã có.
    ms = data["milestone"]
    if ms.get("title"):
        milestone = _one(
            db.table("milestones")
            .upsert(
                {
                    "roadmap_id": roadmap["id"],
                    "order_no": ms["order_no"],
                    "title": ms["title"],
                    "pass_ratio": ms.get("pass_ratio", 0.8),
                },
                on_conflict="roadmap_id,order_no",
            )
            .execute()
        )
    else:
        found = (
            db.table("milestones")
            .select("*")
            .eq("roadmap_id", roadmap["id"])
            .eq("order_no", ms["order_no"])
            .limit(1)
            .execute()
            .data
        )
        if not found:
            raise RuntimeError(f"Chưa có chặng số {ms['order_no']}: file đầu của chặng phải ghi 'milestone.title'")
        milestone = found[0]

    # 3. Bài học. Lộ trình và chặng ở trên là khung, luôn cập nhật; nội dung bài đã xuất bản thì không đụng tới ở chế độ --review.
    if review:
        existing = db.table("lessons").select("status").eq("code", lesson["code"]).limit(1).execute().data
        if existing and existing[0]["status"] == "published":
            print(f"  - {lesson['code']}: đã xuất bản, giữ nguyên nội dung")
            return {"code": lesson["code"], "skipped": True}
    lesson_row = {
        "code": lesson["code"],
        "milestone_id": milestone["id"],
        "order_no": lesson["order_no"],
        "title": lesson["title"],
        "level": level,
        "description": lesson.get("description"),
        "is_sample": lesson.get("is_sample", False),
        "status": status,
    }
    if created_by:
        lesson_row["created_by"] = created_by
    row = _one(db.table("lessons").upsert(lesson_row, on_conflict="code").execute())
    lesson_id = row["id"]

    # 4. Từ vựng, Kanji, ngữ pháp: xoá bản cũ của bài rồi ghi lại đúng theo file.
    for table in ("vocabulary", "kanji", "grammar_points"):
        db.table(table).delete().eq("lesson_id", lesson_id).execute()

    vocab_rows = [
        {
            "lesson_id": lesson_id,
            "order_no": v.get("order_no", i),
            "word": v["word"],
            "furigana": v["furigana"],
            "han_viet": v.get("han_viet"),
            "meaning_vi": v["meaning_vi"],
            "example_ja": v.get("example_ja"),
            "example_vi": v.get("example_vi"),
            "audio_url": v.get("audio_url"),
        }
        for i, v in enumerate(data.get("vocabulary", []), 1)
    ]
    kanji_rows = [
        {
            "lesson_id": lesson_id,
            "order_no": k.get("order_no", i),
            "character": k["character"],
            "on_reading": k.get("on_reading"),
            "kun_reading": k.get("kun_reading"),
            "han_viet": k.get("han_viet"),
            "meaning_vi": k["meaning_vi"],
            "radical": k.get("radical"),
            "stroke_count": k.get("stroke_count"),
            "compounds": k.get("compounds", []),
        }
        for i, k in enumerate(data.get("kanji", []), 1)
    ]
    grammar_rows = [
        {
            "lesson_id": lesson_id,
            "order_no": g.get("order_no", i),
            "pattern": g["pattern"],
            "meaning_vi": g["meaning_vi"],
            "usage": g.get("usage"),
            "notes": g.get("notes"),
            "examples": g.get("examples", []),
        }
        for i, g in enumerate(data.get("grammar", []), 1)
    ]
    for table, rows in (("vocabulary", vocab_rows), ("kanji", kanji_rows), ("grammar_points", grammar_rows)):
        if rows:
            db.table(table).insert(rows).execute()

    # 5. Câu hỏi: khoá là 'code'.
    question_rows = [
        {
            "code": q["code"],
            "lesson_id": lesson_id,
            "level": level,
            "skill": q["skill"],
            "jlpt_type": q.get("jlpt_type", "multiple_choice"),
            "difficulty": q.get("difficulty", 0.5),
            "question_text": q["question_text"],
            "passage": q.get("passage"),
            "audio_url": q.get("audio_url"),
            "options": q["options"],
            "correct_key": q["correct_key"],
            "explanation": q["explanation"],
            "status": status,
            **({"created_by": created_by} if created_by else {}),
        }
        for q in data.get("questions", [])
    ]
    if question_rows:
        db.table("questions").upsert(question_rows, on_conflict="code").execute()

    print(
        f"  ✓ {lesson['code']}{' (chờ duyệt)' if review else ''}: {len(vocab_rows)} từ vựng, {len(kanji_rows)} Kanji, "
        f"{len(grammar_rows)} mẫu ngữ pháp, {len(question_rows)} câu hỏi"
    )
    return {
        "code": lesson["code"],
        "skipped": False,
        "vocabulary": len(vocab_rows),
        "kanji": len(kanji_rows),
        "grammar": len(grammar_rows),
        "questions": len(question_rows),
    }


# --------------------------------------------------------------------------- chạy
def level_files(level: str) -> list[str]:
    """Tên các file seed của một cấp độ theo thứ tự, ví dụ level_files("N4") -> ["n4_l01.json", ...]."""
    return [p.name for p in sorted(SEED_DIR.glob(f"{level.lower()}_l*.json"))]


def load_files(names: list[str]) -> list[tuple[str, dict]]:
    paths = [SEED_DIR / n for n in names] if names else sorted(SEED_DIR.glob("n*_l*.json"))
    if not paths:
        sys.exit(f"Không thấy file nào trong {SEED_DIR}")
    files = []
    for p in paths:
        if not p.exists():
            sys.exit(f"Không thấy file {p}")
        try:
            files.append((p.name, json.loads(p.read_text(encoding="utf-8"))))
        except json.JSONDecodeError as exc:
            sys.exit(f"{p.name}: JSON sai cú pháp ở dòng {exc.lineno}, cột {exc.colno}: {exc.msg}")
    return files


def main() -> None:
    parser = argparse.ArgumentParser(description="Nạp dữ liệu mẫu vào Supabase")
    parser.add_argument("files", nargs="*", help="tên file trong db/seed (bỏ trống = tất cả n*_l*.json)")
    parser.add_argument("--check", action="store_true", help="chỉ kiểm tra file, không nạp")
    parser.add_argument("--review", action="store_true", help="nạp ở trạng thái Chờ duyệt thay vì Đã xuất bản")
    parser.add_argument("--to-excel", metavar="FILE", help="không nạp, chỉ ghi các file JSON ra một file Excel theo mẫu")
    parser.add_argument("--level", choices=sorted(LEVELS), help="chỉ lấy các file của một cấp độ, ví dụ --level N4")
    args = parser.parse_args()

    names = args.files
    if args.level:
        names = [n for n in (names or level_files(args.level)) if n.lower().startswith(args.level.lower() + "_")]
        if not names:
            sys.exit(f"Không có file nào của cấp {args.level} trong {SEED_DIR}")
    files = load_files(names)
    all_errors: list[str] = []
    for name, data in files:
        all_errors += validate(data, name)
    if all_errors:
        print("Dữ liệu chưa hợp lệ, hãy sửa rồi chạy lại:")
        for e in all_errors:
            print("  ✗", e)
        sys.exit(1)
    print(f"Đã kiểm tra {len(files)} file: hợp lệ.")
    if args.check:
        return
    if args.to_excel:
        from app.modules.admin_content.excel_import import seed_to_workbook

        Path(args.to_excel).write_bytes(seed_to_workbook([data for _, data in files]))
        print(f"Đã ghi {len(files)} bài ra {args.to_excel}. Mở bằng Excel, sửa rồi tải lên ở Quản trị > Nhập từ Excel.")
        return

    # Chỉ import khi thật sự nạp, để --check chạy được mà không cần .env
    from app.core.supabase import get_admin_client

    db = get_admin_client()
    state: dict = {}
    print("Đang nạp vào Supabase...")
    # file đầu của mỗi chặng ghi 'roadmap'/'milestone.title', nên nạp theo thứ tự tên file
    for name, data in files:
        import_one(db, data, state, review=args.review)
    if args.review:
        print("Xong. Vào trang Quản trị > Kiểm duyệt để duyệt rồi xuất bản các bài mới.")
    else:
        print("Xong. Mở Supabase > Table Editor để xem dữ liệu.")


if __name__ == "__main__":
    main()
