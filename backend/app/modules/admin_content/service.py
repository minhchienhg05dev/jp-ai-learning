"""Nghiệp vụ CMS: biên soạn bài (UC23), ngân hàng câu hỏi (UC26), kiểm duyệt và xuất bản (UC25).

Vòng đời nội dung (SD01): draft -> pending_review -> approved | needs_changes | rejected -> published -> hidden.
- Chỉ sửa được khi draft hoặc needs_changes.
- BR13 (bốn mắt): người soạn không được duyệt nội dung của chính mình.
- Học viên chỉ thấy published (BR14), nên bài mới phải qua duyệt và xuất bản.
"""
from datetime import datetime, timezone

from fastapi import HTTPException, status

from app.core.security import CurrentUser
from app.core.supabase import get_admin_client, parallel, run_async
from app.modules.admin_content.validation import (
    check_grammar_examples,
    check_part_count,
    check_question,
    unprocessable,
)

EDITABLE = {"draft", "needs_changes"}
PART_TABLE = {"vocabulary": "vocabulary", "kanji": "kanji", "grammar": "grammar_points"}
DECISION_STATUS = {"approve": "approved", "request_changes": "needs_changes", "reject": "rejected"}
MIN_QUESTIONS_PER_LESSON = 3


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _not_found(msg: str) -> HTTPException:
    return HTTPException(status.HTTP_404_NOT_FOUND, msg)


def _conflict(msg: str) -> HTTPException:
    return HTTPException(status.HTTP_409_CONFLICT, msg)


def _get(db, table: str, row_id: str, label: str) -> dict:
    rows = db.table(table).select("*").eq("id", row_id).limit(1).execute().data
    if not rows:
        raise _not_found(f"Không tìm thấy {label}")
    return rows[0]


def _names(db, user_ids: set[str]) -> dict[str, str]:
    ids = [u for u in user_ids if u]
    if not ids:
        return {}
    return {p["id"]: p.get("display_name") or "" for p in db.table("profiles").select("id,display_name").in_("id", ids).execute().data}


# ================================================================ tổng quan
def summary() -> dict:
    db = get_admin_client()
    lessons = db.table("lessons").select("status").execute().data
    questions = db.table("questions").select("status").execute().data

    def count(rows):
        out: dict[str, int] = {}
        for r in rows:
            out[r["status"]] = out.get(r["status"], 0) + 1
        return out

    return {"lessons": count(lessons), "questions": count(questions)}


def milestones() -> list[dict]:
    """Danh sách chặng để chọn khi tạo bài (bài phải thuộc một chặng mới hiện trong lộ trình)."""
    db = get_admin_client()
    roadmaps = {r["id"]: r for r in db.table("roadmaps").select("id,code,title,level").execute().data}
    rows = db.table("milestones").select("*").order("order_no").execute().data
    out = []
    for m in rows:
        r = roadmaps.get(m["roadmap_id"], {})
        out.append(
            {
                "id": m["id"],
                "order_no": m["order_no"],
                "title": m["title"],
                "roadmap_code": r.get("code"),
                "level": r.get("level"),
            }
        )
    return sorted(out, key=lambda m: (m["roadmap_code"] or "", m["order_no"]))


# ================================================================ bài học (UC23)
# Supabase trả tối đa một số dòng mỗi lần hỏi (mặc định 1000, cấu hình "Max rows"), dòng thừa bị cắt mà không báo lỗi.
PAGE_ROWS = 1000


def _all_rows(db, table: str, cols: str, lesson_ids: list[str] | None = None) -> list[dict]:
    """Lấy hết dòng của bảng (lọc theo lesson_ids nếu có), kể cả khi vượt giới hạn dòng mỗi lần hỏi.

    Trang đầu hỏi kèm tổng số dòng (count="exact") nên thường chỉ cần một lượt; chỉ hỏi thêm khi còn thiếu.
    Mỗi trang tạo truy vấn mới vì builder của thư viện bị sửa tại chỗ. Sắp theo id để các trang không chồng nhau.
    """

    def page(start: int, with_total: bool):
        q = db.table(table).select(cols, count="exact") if with_total else db.table(table).select(cols)
        if lesson_ids is not None:
            q = q.in_("lesson_id", lesson_ids)
        return q.order("id").range(start, start + PAGE_ROWS - 1).execute()

    first = page(0, True)
    rows = list(first.data or [])
    total = first.count if first.count is not None else len(rows)
    while len(rows) < total:
        more = page(len(rows), False).data or []
        if not more:
            break
        rows.extend(more)
    return rows


def _per_lesson(rows: list[dict], skip_archived: bool = False) -> dict[str, int]:
    out: dict[str, int] = {}
    for r in rows:
        if skip_archived and r.get("status") == "archived":
            continue
        out[r["lesson_id"]] = out.get(r["lesson_id"], 0) + 1
    return out


def list_lessons(status_: str | None, level: str | None) -> list[dict]:
    # Trước đây 6 lượt hỏi nối tiếp (mỗi lượt đi Ireland ~0,3-1 s). Giờ: các bảng đếm hỏi cùng lúc, rồi một lượt lấy tên.
    db = get_admin_client()

    def fetch_lessons() -> list[dict]:
        q = db.table("lessons").select("*")
        if status_:
            q = q.eq("status", status_)
        if level:
            q = q.eq("level", level)
        return q.order("code").execute().data

    def fetch_counts(ids: list[str] | None):
        return (
            lambda: _all_rows(db, "vocabulary", "lesson_id", ids),
            lambda: _all_rows(db, "kanji", "lesson_id", ids),
            lambda: _all_rows(db, "grammar_points", "lesson_id", ids),
            lambda: _all_rows(db, "questions", "lesson_id,status", ids),
        )

    if status_ or level:
        # Có lọc: thường ít bài, chỉ đếm cho các bài đó (danh sách id ngắn, không làm dài địa chỉ truy vấn)
        lessons = fetch_lessons()
        ids = [l["id"] for l in lessons]
        v_rows, k_rows, g_rows, q_rows = parallel(*fetch_counts(ids)) if ids else ([], [], [], [])
    else:
        # Không lọc: lấy mọi bài nên đếm cả bảng, không cần gửi danh sách id, hỏi cùng lúc với danh sách bài
        lessons, v_rows, k_rows, g_rows, q_rows = parallel(fetch_lessons, *fetch_counts(None))

    v, k, g = _per_lesson(v_rows), _per_lesson(k_rows), _per_lesson(g_rows)
    qs = _per_lesson(q_rows, skip_archived=True)
    names = _names(db, {l.get("created_by") for l in lessons})
    return [
        {
            "id": l["id"],
            "code": l["code"],
            "title": l["title"],
            "level": l["level"],
            "status": l["status"],
            "milestone_id": l.get("milestone_id"),
            "order_no": l["order_no"],
            "is_sample": l.get("is_sample", False),
            "created_by_name": names.get(l.get("created_by")),
            "updated_at": str(l.get("updated_at") or ""),
            "counts": {"vocabulary": v.get(l["id"], 0), "kanji": k.get(l["id"], 0), "grammar": g.get(l["id"], 0), "questions": qs.get(l["id"], 0)},
        }
        for l in lessons
    ]


def create_lesson(user: CurrentUser, data: dict) -> dict:
    db = get_admin_client()
    if db.table("lessons").select("id").eq("code", data["code"]).limit(1).execute().data:
        raise _conflict(f"Mã bài {data['code']} đã tồn tại")
    if data.get("milestone_id"):
        _get(db, "milestones", data["milestone_id"], "chặng")
    row = {**data, "status": "draft", "created_by": user.id}
    return db.table("lessons").insert(row).execute().data[0]


def _review_rows(db, entity_type: str, entity_id: str):
    """Hàm đọc các lượt duyệt (chưa chạy), để gửi song song với truy vấn khác."""
    return (
        db.table("content_reviews")
        .select("*")
        .eq("entity_type", entity_type)
        .eq("entity_id", entity_id)
        .order("created_at", desc=True)
        .execute
    )


def _format_reviews(rows: list[dict], names: dict[str, str]) -> list[dict]:
    return [
        {
            "decision": r["decision"],
            "comment": r.get("comment"),
            "reviewer_name": names.get(r["reviewer_id"]),
            "created_at": str(r.get("created_at") or ""),
        }
        for r in rows
    ]


def _review_comments(db, entity_type: str, entity_id: str) -> list[dict]:
    rows = _review_rows(db, entity_type, entity_id)().data
    return _format_reviews(rows, _names(db, {r["reviewer_id"] for r in rows}))


def get_lesson(lesson_id: str) -> dict:
    # Đợt 1: bài, 3 phần nội dung, câu hỏi, lượt duyệt gửi cùng lúc. Đợt 2: tên người soạn và người duyệt trong một truy vấn.
    # (Trước đây khoảng 8 truy vấn nối tiếp, mỗi truy vấn ~270 ms.)
    db = get_admin_client()

    def children(table: str):
        return db.table(table).select("*").eq("lesson_id", lesson_id).order("order_no").execute

    lesson, vocab, kanji, grammar, questions, reviews = parallel(
        lambda: _get(db, "lessons", lesson_id, "bài học"),
        children("vocabulary"),
        children("kanji"),
        children("grammar_points"),
        db.table("questions").select("*").eq("lesson_id", lesson_id).order("code").execute,
        _review_rows(db, "lesson", lesson_id),
    )
    names = _names(db, {lesson.get("created_by")} | {r["reviewer_id"] for r in reviews.data})
    return {
        **lesson,
        "created_by_name": names.get(lesson.get("created_by")),
        "vocabulary": vocab.data,
        "kanji": kanji.data,
        "grammar": grammar.data,
        "questions": [q for q in questions.data if q["status"] != "archived"],
        "reviews": _format_reviews(reviews.data, names),
    }


def _require_editable(row: dict, label: str) -> None:
    if row["status"] not in EDITABLE:
        raise _conflict(f"{label} đang ở trạng thái '{row['status']}', chỉ sửa được khi là bản nháp hoặc cần sửa")


def update_lesson(lesson_id: str, data: dict) -> dict:
    db = get_admin_client()
    lesson = _get(db, "lessons", lesson_id, "bài học")
    _require_editable(lesson, "Bài học")
    if data.get("milestone_id"):
        _get(db, "milestones", data["milestone_id"], "chặng")
    if data:
        db.table("lessons").update({**data, "updated_at": _now()}).eq("id", lesson_id).execute()
    return get_lesson(lesson_id)


def replace_part(lesson_id: str, part: str, items: list[dict]) -> dict:
    """Ghi đè toàn bộ từ vựng / Kanji / ngữ pháp của bài theo danh sách gửi lên."""
    db = get_admin_client()
    lesson = _get(db, "lessons", lesson_id, "bài học")
    _require_editable(lesson, "Bài học")
    check_part_count(part, items)
    if part == "grammar":
        check_grammar_examples(items)
    table = PART_TABLE[part]
    # Cập nhật updated_at chạy nền, cùng lúc với xoá rồi chèn (xoá phải xong trước khi chèn)
    touched = run_async(db.table("lessons").update({"updated_at": _now()}).eq("id", lesson_id).execute)
    db.table(table).delete().eq("lesson_id", lesson_id).execute()
    rows = [{**item, "lesson_id": lesson_id, "order_no": i} for i, item in enumerate(items, 1)]
    if rows:
        db.table(table).insert(rows).execute()
    touched.result()
    return get_lesson(lesson_id)


def submit_lesson(lesson_id: str) -> dict:
    """Gửi duyệt bài kèm các câu hỏi đang là bản nháp của bài."""
    db = get_admin_client()
    lesson = get_lesson(lesson_id)
    _require_editable(lesson, "Bài học")
    if not lesson["vocabulary"] and not lesson["grammar"]:
        raise unprocessable("Bài cần có ít nhất 1 từ vựng hoặc 1 mẫu ngữ pháp trước khi gửi duyệt")
    if len(lesson["questions"]) < MIN_QUESTIONS_PER_LESSON:
        raise unprocessable(f"Bài cần ít nhất {MIN_QUESTIONS_PER_LESSON} câu hỏi kiểm tra trước khi gửi duyệt")
    now = _now()
    ids = [q["id"] for q in lesson["questions"] if q["status"] in EDITABLE]
    # Một lệnh cho cả bài, một lệnh cho mọi câu hỏi cần gửi, chạy song song; không đọc lại cả bài lần nữa
    writes = [db.table("lessons").update({"status": "pending_review", "updated_at": now}).eq("id", lesson_id).execute]
    if ids:
        writes.append(db.table("questions").update({"status": "pending_review", "updated_at": now}).in_("id", ids).execute)
    parallel(*writes)
    sent = set(ids)
    return {
        **lesson,
        "status": "pending_review",
        "updated_at": now,
        "questions": [{**q, "status": "pending_review", "updated_at": now} if q["id"] in sent else q for q in lesson["questions"]],
    }


# ================================================================ câu hỏi (UC26)
def list_questions(lesson_id: str | None, skill: str | None, status_: str | None, text: str | None) -> list[dict]:
    db = get_admin_client()
    q = db.table("questions").select("*")
    if lesson_id:
        q = q.eq("lesson_id", lesson_id)
    if skill:
        q = q.eq("skill", skill)
    if status_:
        q = q.eq("status", status_)
    rows = q.order("code").execute().data
    if text:
        needle = text.lower()
        rows = [r for r in rows if needle in r["question_text"].lower() or needle in r["code"].lower()]
    return rows[:200]


def _next_code(db, lesson: dict) -> str:
    prefix = f"Q_{lesson['code']}_"
    used = [r["code"] for r in db.table("questions").select("code").eq("lesson_id", lesson["id"]).execute().data]
    numbers = [int(c[len(prefix):]) for c in used if c.startswith(prefix) and c[len(prefix):].isdigit()]
    return f"{prefix}{(max(numbers) + 1) if numbers else 1:03d}"


def create_question(user: CurrentUser, data: dict) -> dict:
    db = get_admin_client()
    lesson = _get(db, "lessons", data["lesson_id"], "bài học")
    check_question(data["options"], data["correct_key"], data["explanation"])
    code = data.get("code") or _next_code(db, lesson)
    if db.table("questions").select("id").eq("code", code).limit(1).execute().data:
        raise _conflict(f"Mã câu hỏi {code} đã tồn tại")
    row = {**data, "code": code, "level": lesson["level"], "status": "draft", "created_by": user.id}
    return db.table("questions").insert(row).execute().data[0]


def update_question(question_id: str, data: dict) -> dict:
    db = get_admin_client()
    q = _get(db, "questions", question_id, "câu hỏi")
    _require_editable(q, "Câu hỏi")
    check_question(data["options"], data["correct_key"], data["explanation"])
    data = {k: v for k, v in data.items() if k not in {"code", "lesson_id"}}
    db.table("questions").update({**data, "updated_at": _now()}).eq("id", question_id).execute()
    return _get(db, "questions", question_id, "câu hỏi")


def submit_question(question_id: str) -> dict:
    db = get_admin_client()
    q = _get(db, "questions", question_id, "câu hỏi")
    _require_editable(q, "Câu hỏi")
    db.table("questions").update({"status": "pending_review", "updated_at": _now()}).eq("id", question_id).execute()
    return _get(db, "questions", question_id, "câu hỏi")


def archive_question(question_id: str) -> dict:
    """Không xoá cứng vì câu có thể đã nằm trong bài làm của học viên."""
    db = get_admin_client()
    _get(db, "questions", question_id, "câu hỏi")
    db.table("questions").update({"status": "archived", "updated_at": _now()}).eq("id", question_id).execute()
    return _get(db, "questions", question_id, "câu hỏi")


# ================================================================ kiểm duyệt và xuất bản (UC25)
def review_queue() -> list[dict]:
    # 2 đợt song song thay vì 4 truy vấn nối tiếp: (bài, câu hỏi chờ duyệt) rồi (mã bài của câu lẻ, tên người soạn)
    db = get_admin_client()
    lessons_res, questions_res = parallel(
        db.table("lessons").select("*").eq("status", "pending_review").order("updated_at").execute,
        db.table("questions").select("*").eq("status", "pending_review").order("updated_at").execute,
    )
    lessons, questions = lessons_res.data, questions_res.data
    pending_lesson_ids = {l["id"] for l in lessons}
    # Câu hỏi đi kèm bài đang chờ duyệt được duyệt cùng bài, không hiện riêng
    loose = [q for q in questions if q.get("lesson_id") not in pending_lesson_ids]
    ids = list({q["lesson_id"] for q in loose if q.get("lesson_id")})

    def codes() -> dict:
        if not ids:
            return {}
        return {l["id"]: l["code"] for l in db.table("lessons").select("id,code").in_("id", ids).execute().data}

    lesson_codes, names = parallel(codes, lambda: _names(db, {r.get("created_by") for r in lessons + loose}))
    items = [
        {
            "entity_type": "lesson",
            "id": l["id"],
            "code": l["code"],
            "title": l["title"],
            "created_by": l.get("created_by"),
            "created_by_name": names.get(l.get("created_by")),
            "submitted_at": str(l.get("updated_at") or ""),
            "question_count": sum(1 for q in questions if q.get("lesson_id") == l["id"]),
        }
        for l in lessons
    ] + [
        {
            "entity_type": "question",
            "id": q["id"],
            "code": q["code"],
            "title": q["question_text"],
            "lesson_code": lesson_codes.get(q.get("lesson_id")),
            "created_by": q.get("created_by"),
            "created_by_name": names.get(q.get("created_by")),
            "submitted_at": str(q.get("updated_at") or ""),
        }
        for q in loose
    ]
    return sorted(items, key=lambda i: i["submitted_at"])


def review(user: CurrentUser, entity_type: str, entity_id: str, decision: str, comment: str | None) -> dict:
    db = get_admin_client()
    table = "lessons" if entity_type == "lesson" else "questions"
    row = _get(db, table, entity_id, "nội dung")
    if row["status"] != "pending_review":
        raise _conflict("Nội dung này không ở trạng thái chờ duyệt")
    if row.get("created_by") == user.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Bạn không thể duyệt nội dung do chính mình soạn (nguyên tắc bốn mắt)")
    if decision != "approve" and not (comment or "").strip():
        raise unprocessable("Yêu cầu sửa hoặc từ chối thì cần ghi nhận xét cho người soạn")

    new_status = DECISION_STATUS[decision]
    db.table("content_reviews").insert(
        {"entity_type": entity_type, "entity_id": entity_id, "reviewer_id": user.id, "decision": decision, "comment": comment}
    ).execute()
    db.table(table).update({"status": new_status, "updated_at": _now()}).eq("id", entity_id).execute()
    if entity_type == "lesson":
        # Duyệt bài là duyệt cả các câu hỏi gửi kèm
        for q in db.table("questions").select("id,status").eq("lesson_id", entity_id).execute().data:
            if q["status"] == "pending_review":
                db.table("questions").update({"status": new_status, "updated_at": _now()}).eq("id", q["id"]).execute()
    return {"entity_type": entity_type, "entity_id": entity_id, "status": new_status}


def publish_lesson(lesson_id: str) -> dict:
    db = get_admin_client()
    lesson = _get(db, "lessons", lesson_id, "bài học")
    if lesson["status"] != "approved":
        raise _conflict("Chỉ xuất bản được bài đã duyệt")
    if not lesson.get("milestone_id"):
        raise unprocessable("Bài chưa thuộc chặng nào nên học viên sẽ không thấy. Gán chặng trước khi xuất bản")
    db.table("lessons").update({"status": "published", "updated_at": _now()}).eq("id", lesson_id).execute()
    published = 0
    for q in db.table("questions").select("id,status").eq("lesson_id", lesson_id).execute().data:
        if q["status"] == "approved":
            db.table("questions").update({"status": "published", "updated_at": _now()}).eq("id", q["id"]).execute()
            published += 1
    return {"lesson_id": lesson_id, "status": "published", "published_questions": published}


def publish_question(question_id: str) -> dict:
    db = get_admin_client()
    q = _get(db, "questions", question_id, "câu hỏi")
    if q["status"] != "approved":
        raise _conflict("Chỉ xuất bản được câu hỏi đã duyệt")
    db.table("questions").update({"status": "published", "updated_at": _now()}).eq("id", question_id).execute()
    return {"question_id": question_id, "status": "published"}


def hide_lesson(lesson_id: str) -> dict:
    db = get_admin_client()
    lesson = _get(db, "lessons", lesson_id, "bài học")
    if lesson["status"] != "published":
        raise _conflict("Chỉ ẩn được bài đang xuất bản")
    db.table("lessons").update({"status": "hidden", "updated_at": _now()}).eq("id", lesson_id).execute()
    return {"lesson_id": lesson_id, "status": "hidden"}


def history(entity_type: str, entity_id: str) -> list[dict]:
    return _review_comments(get_admin_client(), entity_type, entity_id)
