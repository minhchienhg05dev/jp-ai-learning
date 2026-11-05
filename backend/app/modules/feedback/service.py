"""Báo lỗi nội dung (UC15, FR-21, BR23) và xử lý phiếu (UC30, FR-50).

BR23: mô tả tối thiểu 10 ký tự; tối đa 20 phiếu mỗi ngày mỗi học viên; phiếu trùng nội dung được gộp
(tăng report_count); phiếu nghiêm trọng xử lý trong 48 giờ.
"""
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status

from app.core.security import CurrentUser
from app.core.supabase import get_admin_client
from app.modules.progress.activity import VN_TZ

DAILY_LIMIT = 20
CRITICAL_TYPES = {"wrong_answer"}  # đáp án sai ảnh hưởng điểm, cần xử lý trong 48 giờ
OPEN = ("new", "in_progress")
ISSUE_NAMES = {
    "wrong_answer": "Đáp án sai",
    "typo_furigana": "Lỗi chính tả, furigana",
    "unclear_explanation": "Giải thích khó hiểu",
    "audio": "Âm thanh",
    "ai_wrong": "AI giải thích sai",
    "other": "Khác",
}


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _start_of_day_vn() -> str:
    d = datetime.now(VN_TZ).replace(hour=0, minute=0, second=0, microsecond=0)
    return d.astimezone(timezone.utc).isoformat()


def create(user: CurrentUser, entity_type: str, entity_id: str | None, issue_type: str, description: str) -> dict:
    description = description.strip()
    if len(description) < 10:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Mô tả cần ít nhất 10 ký tự")
    db = get_admin_client()
    today = db.table("feedback_tickets").select("id").eq("user_id", user.id).gte("created_at", _start_of_day_vn()).execute().data
    if len(today) >= DAILY_LIMIT:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Bạn đã gửi 20 phiếu hôm nay, vui lòng gửi tiếp vào ngày mai")

    if entity_id:
        # Gộp phiếu trùng: cùng nội dung, cùng loại lỗi, phiếu cũ chưa xử lý xong
        same = (
            db.table("feedback_tickets").select("*").eq("entity_type", entity_type).eq("entity_id", entity_id)
            .eq("issue_type", issue_type).in_("status", list(OPEN)).limit(1).execute().data
        )
        if same:
            t = same[0]
            db.table("feedback_tickets").update({"report_count": int(t.get("report_count") or 1) + 1, "updated_at": _now()}).eq("id", t["id"]).execute()
            return {"id": t["id"], "merged": True, "message": "Lỗi này đã có người báo, chúng tôi ghi nhận thêm phiếu của bạn. Cảm ơn bạn!"}

    row = (
        db.table("feedback_tickets")
        .insert(
            {
                "user_id": user.id,
                "entity_type": entity_type,
                "entity_id": entity_id,
                "issue_type": issue_type,
                "description": description,
                "severity": "critical" if issue_type in CRITICAL_TYPES else "normal",
                "status": "new",
                "created_at": _now(),
            }
        )
        .execute()
        .data[0]
    )
    return {"id": row["id"], "merged": False, "message": "Đã gửi phiếu báo lỗi. Bạn sẽ thấy phản hồi trong Hồ sơ > Phiếu báo lỗi."}


def mine(user: CurrentUser) -> list[dict]:
    rows = get_admin_client().table("feedback_tickets").select("*").eq("user_id", user.id).order("created_at", desc=True).execute().data
    return [_out(r) for r in rows]


def _out(r: dict, title: str | None = None) -> dict:
    created = r.get("created_at")
    due = None
    if r.get("severity") == "critical" and created:
        due = (datetime.fromisoformat(str(created).replace("Z", "+00:00")) + timedelta(hours=48)).isoformat()
    return {
        "id": r["id"],
        "entity_type": r.get("entity_type"),
        "entity_id": r.get("entity_id"),
        "entity_title": title,
        "issue_type": r["issue_type"],
        "issue_name": ISSUE_NAMES.get(r["issue_type"], r["issue_type"]),
        "description": r["description"],
        "report_count": r.get("report_count") or 1,
        "severity": r.get("severity") or "normal",
        "status": r.get("status") or "new",
        "response": r.get("response"),
        "created_at": created,
        "updated_at": r.get("updated_at"),
        "due_at": due,
    }


# ---------------------------------------------------------------- xử lý phiếu (UC30)
def queue(status_filter: str | None) -> list[dict]:
    db = get_admin_client()
    q = db.table("feedback_tickets").select("*")
    if status_filter == "open":
        q = q.in_("status", list(OPEN))
    elif status_filter:
        q = q.eq("status", status_filter)
    rows = q.execute().data
    # Ưu tiên: nghiêm trọng trước, nhiều người báo trước, cũ trước
    rows.sort(key=lambda r: (r.get("severity") != "critical", -(r.get("report_count") or 1), str(r.get("created_at"))))

    titles: dict[str, str] = {}
    lesson_ids = [r["entity_id"] for r in rows if r.get("entity_type") == "lesson" and r.get("entity_id")]
    question_ids = [r["entity_id"] for r in rows if r.get("entity_type") == "question" and r.get("entity_id")]
    if lesson_ids:
        titles |= {l["id"]: l["title"] for l in db.table("lessons").select("id, title").in_("id", lesson_ids).execute().data}
    if question_ids:
        titles |= {q["id"]: q["question_text"] for q in db.table("questions").select("id, question_text").in_("id", question_ids).execute().data}
    return [_out(r, titles.get(r.get("entity_id"))) for r in rows]


def handle(user: CurrentUser, ticket_id: str, new_status: str | None, response: str | None, severity: str | None, hide_content: bool) -> dict:
    db = get_admin_client()
    rows = db.table("feedback_tickets").select("*").eq("id", ticket_id).limit(1).execute().data
    if not rows:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Không tìm thấy phiếu")
    t = rows[0]
    if new_status in ("fixed", "not_an_issue") and not (response or t.get("response")):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Cần viết phản hồi cho học viên trước khi đóng phiếu")
    update = {"handler_id": user.id, "updated_at": _now()}
    if new_status:
        update["status"] = new_status
    if response is not None:
        update["response"] = response.strip()
    if severity:
        update["severity"] = severity
    db.table("feedback_tickets").update(update).eq("id", ticket_id).execute()

    hidden = False
    if hide_content and t.get("entity_id") and t.get("entity_type") in ("lesson", "question"):
        # FR-50: tạm ẩn nội dung sai nghiêm trọng cho tới khi sửa xong và duyệt lại
        table = "lessons" if t["entity_type"] == "lesson" else "questions"
        db.table(table).update({"status": "hidden"}).eq("id", t["entity_id"]).execute()
        hidden = True
    out = _out({**t, **update})
    out["content_hidden"] = hidden
    return out
