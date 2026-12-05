"""Thi thử JLPT (UC13, FR-18, FR-19, BR24) và luyện Nghe - Đọc hiểu (UC11, FR-15).

Thi thử: bốc câu đã xuất bản theo ma trận của đề; đồng hồ theo máy chủ (deadline_at); đáp án lưu mỗi lần chọn
(state.answers) để tải lại trang hoặc mất mạng vẫn làm tiếp; hết giờ thì tự nộp; chấm theo thang 180 của JLPT
(Kiến thức ngôn ngữ - Đọc hiểu 120 điểm, Nghe 60 điểm), có điểm đỗ và điểm sàn từng phần. Câu sai vào Sổ tay lỗi sai.

Nghe - Đọc: dựng bài từ câu ví dụ của các bài đã mở khoá (nội dung đã kiểm duyệt); audio đọc bằng giọng tiếng Nhật
của trình duyệt; sau khi nộp có script, bản dịch.
"""
import random
from datetime import timedelta

from fastapi import HTTPException, status

from app.core.security import CurrentUser
from app.core.supabase import get_admin_client, parallel
from app.modules.exam.bank import bank, now_utc, parse_ts, public, questions_by_id, reviewed

GRACE_SECONDS = 5  # độ trễ mạng khi lưu đáp án sát giờ
LANGUAGE_MAX, LISTENING_MAX = 120, 60
FLOOR = {"language": 38, "listening": 19}  # điểm sàn JLPT N4, N5


# ---------------------------------------------------------------- danh sách đề
def list_exams(user: CurrentUser) -> list[dict]:
    db = get_admin_client()
    exams, attempts = parallel(
        lambda: db.table("mock_exams").select("*").eq("status", "published").execute().data,
        lambda: db.table("quiz_attempts").select("*").eq("user_id", user.id).eq("kind", "mock_exam").execute().data,
    )
    out = []
    for e in sorted(exams, key=lambda e: ("N5", "N4", "N3", "N2", "N1").index(e["level"]) if e["level"] in ("N5", "N4", "N3", "N2", "N1") else 9):
        mine = [a for a in attempts if a.get("exam_id") == e["id"]]
        done = [a for a in mine if a.get("finished_at")]
        running = next((a for a in mine if not a.get("finished_at") and parse_ts(a["deadline_at"]) > now_utc()), None)
        best = max((a["score"]["total"] for a in done if a.get("score")), default=None)
        out.append(
            {
                "id": e["id"],
                "level": e["level"],
                "title": e["title"],
                "duration_min": e["duration_min"],
                "pass_score": e["pass_score"],
                "sections": [{"key": s["key"], "title": s["title"], "count": s["count"]} for s in e["sections"]],
                "questions": sum(s["count"] for s in e["sections"]),
                "attempts": len(done),
                "best_score": best,
                "running_attempt": running["id"] if running else None,
                "history": [
                    {"id": a["id"], "total": a["score"]["total"], "passed": a.get("passed"), "finished_at": a["finished_at"]}
                    for a in sorted(done, key=lambda a: a["finished_at"], reverse=True)[:5]
                    if a.get("score")
                ],
            }
        )
    return out


# ---------------------------------------------------------------- làm bài
def start(user: CurrentUser, exam_id: str) -> dict:
    db = get_admin_client()
    rows = db.table("mock_exams").select("*").eq("id", exam_id).eq("status", "published").limit(1).execute().data
    if not rows:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Không tìm thấy đề thi")
    exam = rows[0]
    now = now_utc()
    running = [
        a
        for a in db.table("quiz_attempts").select("*").eq("user_id", user.id).eq("kind", "mock_exam").eq("exam_id", exam_id).execute().data
        if not a.get("finished_at")
    ]
    for a in running:
        if parse_ts(a["deadline_at"]) > now:
            return _view(db, a, exam)  # FR-19: đang làm dở thì làm tiếp
        _submit(db, a, exam)  # bài cũ đã hết giờ mà chưa nộp: chấm luôn

    qs, _ = bank(db, exam["level"])
    used: set[str] = set()
    sections = []
    for s in exam["sections"]:
        pool = [q for q in qs if q.get("skill") in s["skills"] and q["id"] not in used]
        if len(pool) < s["count"]:
            raise HTTPException(
                status.HTTP_409_CONFLICT, f"Ngân hàng câu hỏi chưa đủ cho phần {s['title']}: cần {s['count']} câu, mới có {len(pool)} (BR24)"
            )
        picked = random.sample(pool, s["count"])
        picked.sort(key=lambda q: (q["lesson_idx"], q.get("difficulty") or 0))  # dễ trước khó sau như đề thật
        used |= {q["id"] for q in picked}
        sections.append({"key": s["key"], "title": s["title"], "skills": s["skills"], "question_ids": [q["id"] for q in picked]})

    row = (
        db.table("quiz_attempts")
        .insert(
            {
                "user_id": user.id,
                "kind": "mock_exam",
                "exam_id": exam_id,
                "started_at": now.isoformat(),
                "deadline_at": (now + timedelta(minutes=exam["duration_min"])).isoformat(),
                "state": {"sections": sections, "answers": {}, "flags": []},
            }
        )
        .execute()
        .data[0]
    )
    return _view(db, row, exam)


def _attempt(db, user: CurrentUser, attempt_id: str) -> tuple[dict, dict]:
    rows = db.table("quiz_attempts").select("*").eq("id", attempt_id).limit(1).execute().data
    if not rows or rows[0]["user_id"] != user.id or rows[0]["kind"] != "mock_exam":
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Không tìm thấy bài thi")
    exam = db.table("mock_exams").select("*").eq("id", rows[0]["exam_id"]).limit(1).execute().data[0]
    return rows[0], exam


def _view(db, a: dict, exam: dict) -> dict:
    st = a["state"]
    ids = [i for s in st["sections"] for i in s["question_ids"]]
    qs = questions_by_id(db, ids)
    finished = bool(a.get("finished_at"))
    return {
        "attempt_id": a["id"],
        "exam": {"id": exam["id"], "title": exam["title"], "level": exam["level"], "duration_min": exam["duration_min"], "pass_score": exam["pass_score"]},
        "deadline_at": a["deadline_at"],
        "server_now": now_utc().isoformat(),
        "finished": finished,
        "answers": st["answers"],
        "flags": st.get("flags", []),
        "sections": [
            {
                "key": s["key"],
                "title": s["title"],
                "questions": [(reviewed(qs[i], st["answers"].get(i)) if finished else public(qs[i])) for i in s["question_ids"] if i in qs],
            }
            for s in st["sections"]
        ],
        "score": a.get("score") if finished else None,
    }


def get(user: CurrentUser, attempt_id: str) -> dict:
    db = get_admin_client()
    a, exam = _attempt(db, user, attempt_id)
    if not a.get("finished_at") and parse_ts(a["deadline_at"]) < now_utc():
        a = _submit(db, a, exam)  # FR-18: hết giờ thì tự nộp
    return _view(db, a, exam)


def save_answer(user: CurrentUser, attempt_id: str, question_id: str, chosen_key: str | None, flagged: bool | None) -> dict:
    db = get_admin_client()
    a, exam = _attempt(db, user, attempt_id)
    if a.get("finished_at"):
        raise HTTPException(status.HTTP_409_CONFLICT, "Bài thi đã nộp")
    if parse_ts(a["deadline_at"]) + timedelta(seconds=GRACE_SECONDS) < now_utc():
        _submit(db, a, exam)
        raise HTTPException(status.HTTP_409_CONFLICT, "Đã hết giờ, bài thi được nộp tự động")
    st = dict(a["state"])
    if question_id not in {i for s in st["sections"] for i in s["question_ids"]}:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Câu hỏi không thuộc đề này")
    answers = dict(st["answers"])
    if chosen_key is None:
        answers.pop(question_id, None)
    else:
        answers[question_id] = chosen_key
    st["answers"] = answers
    if flagged is not None:
        flags = set(st.get("flags", []))
        flags.add(question_id) if flagged else flags.discard(question_id)
        st["flags"] = sorted(flags)
    db.table("quiz_attempts").update({"state": st}).eq("id", attempt_id).execute()
    return {"saved": True, "answered": len(answers), "server_now": now_utc().isoformat()}


def submit(user: CurrentUser, attempt_id: str) -> dict:
    db = get_admin_client()
    a, exam = _attempt(db, user, attempt_id)
    if not a.get("finished_at"):
        a = _submit(db, a, exam)
    return _view(db, a, exam)


def _submit(db, a: dict, exam: dict) -> dict:
    from app.modules.quiz.service import _mistake_write

    st = a["state"]
    ids = [i for s in st["sections"] for i in s["question_ids"]]
    qs = questions_by_id(db, ids)
    sec_out, lang_c, lang_t, lis_c, lis_t = [], 0, 0, 0, 0
    for s in st["sections"]:
        c = sum(1 for i in s["question_ids"] if i in qs and st["answers"].get(i) == qs[i]["correct_key"])
        t = len(s["question_ids"])
        sec_out.append({"key": s["key"], "title": s["title"], "correct": c, "total": t, "ratio": round(c / t, 3) if t else 0})
        if "listening" in s.get("skills", []):
            lis_c, lis_t = lis_c + c, lis_t + t
        else:
            lang_c, lang_t = lang_c + c, lang_t + t

    has_listening = lis_t > 0
    if has_listening:
        lang = round(LANGUAGE_MAX * lang_c / lang_t) if lang_t else 0
        lis = round(LISTENING_MAX * lis_c / lis_t)
        parts = [
            {"key": "language", "title": "Kiến thức ngôn ngữ - Đọc hiểu", "score": lang, "max": LANGUAGE_MAX, "floor": FLOOR["language"]},
            {"key": "listening", "title": "Nghe hiểu", "score": lis, "max": LISTENING_MAX, "floor": FLOOR["listening"]},
        ]
        note = None
    else:
        # Chưa có phần Nghe: quy đổi phần ngôn ngữ ra thang 180, điểm sàn quy đổi theo cùng tỉ lệ
        lang = round(180 * lang_c / lang_t) if lang_t else 0
        parts = [{"key": "language", "title": "Kiến thức ngôn ngữ - Đọc hiểu", "score": lang, "max": 180, "floor": round(FLOOR["language"] * 180 / LANGUAGE_MAX)}]
        note = "Đề chưa có phần Nghe hiểu: điểm phần ngôn ngữ được quy đổi ra thang 180."
    total = sum(p["score"] for p in parts)
    floors_ok = all(p["score"] >= p["floor"] for p in parts)
    passed = total >= exam["pass_score"] and floors_ok
    correct = lang_c + lis_c
    count = lang_t + lis_t

    score = {
        "total": total,
        "max": 180,
        "pass_score": exam["pass_score"],
        "passed": passed,
        "floors_ok": floors_ok,
        "parts": parts,
        "sections": sec_out,
        "note": note,
        "time_used_sec": int((min(now_utc(), parse_ts(a["deadline_at"])) - parse_ts(a["started_at"])).total_seconds()),
    }
    update = {
        "finished_at": now_utc().isoformat(),
        "total": count,
        "correct": correct,
        "correct_ratio": round(correct / count, 3) if count else 0,
        "passed": passed,
        "score": score,
    }
    # Lưu kết quả và đọc sổ tay lỗi sai cùng lúc (hai việc không phụ thuộc nhau)
    _, mistake_rows = parallel(
        db.table("quiz_attempts").update(update).eq("id", a["id"]).execute,
        db.table("mistake_items").select("*").eq("user_id", a["user_id"]).in_("question_id", ids).execute,
    )

    # FR-17: câu sai vào sổ tay lỗi sai. Mỗi câu một lượt ghi, gửi song song thay vì lần lượt
    # (khoảng 35 câu x ~270 ms nối tiếp làm nộp bài mất hơn 10 giây). dict.fromkeys bỏ câu trùng để không chèn hai lần.
    mistakes = {m["question_id"]: m for m in mistake_rows.data}
    writes = []
    for i in dict.fromkeys(ids):
        if i in qs:
            ok = st["answers"].get(i) == qs[i]["correct_key"]
            w = _mistake_write(db, a["user_id"], a["id"], i, ok, mistakes.get(i))
            if w:
                writes.append(w)
    if writes:
        parallel(*writes)
    return {**a, **update}


# ---------------------------------------------------------------- luyện Nghe - Đọc hiểu (UC11)
def listening_reading(user: CurrentUser, mode: str, count: int) -> dict:
    """Bài luyện từ câu ví dụ của các bài đã mở khoá. listening: nghe câu, chọn nghĩa; reading: đọc câu, chọn nghĩa."""
    from app.modules.learning.service import build_roadmap

    db = get_admin_client()
    roadmap = build_roadmap(user.id)
    lesson_ids = [l["id"] for m in roadmap["milestones"] for l in m["lessons"] if l["is_unlocked"]]
    vocab = db.table("vocabulary").select("*").in_("lesson_id", lesson_ids).execute().data if lesson_ids else []
    sentences = [v for v in vocab if v.get("example_ja") and v.get("example_vi")]
    if len(sentences) < 4:
        raise HTTPException(status.HTTP_409_CONFLICT, "Chưa đủ câu ví dụ trong các bài đã mở. Học thêm bài để mở bài luyện.")
    picked = random.sample(sentences, min(count, len(sentences)))
    items = []
    for v in picked:
        wrong = random.sample([s["example_vi"] for s in sentences if s["example_vi"] != v["example_vi"]], 3)
        options = [{"key": k, "text": t} for k, t in zip("ABCD", random.sample([v["example_vi"], *wrong], 4))]
        glossary = [
            {"word": w["word"], "furigana": w.get("furigana"), "meaning": w["meaning_vi"]}
            for w in vocab
            if w["word"] and w["word"] in v["example_ja"]
        ][:6]
        items.append({"id": v["id"], "options": options, "glossary": glossary, **({"text": v["example_ja"]} if mode == "reading" else {"audio_text": v["example_ja"]})})
    return {"mode": mode, "items": items}


def check_listening_reading(answers: list[dict]) -> dict:
    db = get_admin_client()
    ids = [a["id"] for a in answers]
    vocab = {v["id"]: v for v in db.table("vocabulary").select("*").in_("id", ids).execute().data} if ids else {}
    results = []
    for a in answers:
        v = vocab.get(a["id"])
        if not v:
            continue
        results.append(
            {
                "id": a["id"],
                "correct_text": v["example_vi"],
                "is_correct": (a.get("chosen_text") or "") == v["example_vi"],
                "script": v["example_ja"],
                "translation": v["example_vi"],
                "word": v["word"],
                "furigana": v.get("furigana"),
                "meaning": v["meaning_vi"],
            }
        )
    return {"correct": sum(r["is_correct"] for r in results), "total": len(results), "results": results}
