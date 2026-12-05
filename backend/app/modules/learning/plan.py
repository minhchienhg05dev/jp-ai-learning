"""Kế hoạch học cá nhân (UC16.2 sinh lộ trình cá nhân hoá, UC16.3 tối ưu lộ trình định kỳ).

Kế hoạch tính từ dữ liệu thật của người học, không đoán:
- Mục tiêu trong hồ sơ: cấp JLPT, ngày thi, số phút mỗi ngày (UC06).
- Lộ trình đang học: bài đã xong, bài còn lại (kết quả test đầu vào đã đánh dấu bài vững là xong).
- Thói quen 14 ngày gần nhất: số ngày học, phút học thật (bảng study_days).
- Điểm yếu: câu sai chưa gỡ trong sổ tay lỗi sai theo kỹ năng; số thẻ ôn đến hạn.
Từ đó chia phút mỗi ngày cho ôn tập và bài mới, số bài mỗi tuần, ngày dự kiến xong tuyến, có kịp ngày thi không,
lịch 4 tuần tới và kỹ năng cần tập trung. Tự tính lại mỗi tuần (hoặc khi người học bấm cập nhật) và ghi rõ
thay đổi so với tuần trước. AI (nếu bật) chỉ viết thêm lời nhắn động viên, có nhãn AI; số liệu luôn do hệ thống tính.
"""
import math
from collections import Counter
from datetime import date, datetime, timedelta, timezone

from fastapi import HTTPException

from app.core.supabase import get_admin_client, parallel, run_async
from app.modules.ai import common
from app.modules.learning.service import build_roadmap
from app.modules.progress.activity import today_vn

LESSON_MINUTES = 45      # một bài: từ vựng 15', Kanji 10', ngữ pháp 10', kiểm tra 10'
REFRESH_DAYS = 7         # UC16.3: tự tối ưu lại mỗi tuần
WEEKS_SHOWN = 4
SKILLS = {
    "vocabulary": ("Từ vựng", "/luyen-tap/tu-vung", "Luyện từ vựng 10 phút mỗi ngày ở khu Luyện tập"),
    "kanji": ("Kanji", "/luyen-tap/kanji", "Luyện Kanji và tập viết tay những chữ hay sai"),
    "grammar": ("Ngữ pháp", "/ai/ngu-phap", "Xem lại các câu sai và so sánh các mẫu dễ nhầm"),
    "reading": ("Đọc hiểu", "/luyen-nghe-doc", "Làm thêm bài đọc ngắn ở phần Luyện Nghe - Đọc"),
    "listening": ("Nghe hiểu", "/luyen-nghe-doc", "Nghe lại bài nghe, bật tốc độ chậm rồi tăng dần"),
}
NOTE_SYSTEM = (
    "Bạn là người hướng dẫn học tiếng Nhật thân thiện cho người Việt. Dựa trên số liệu, viết lời nhắn ngắn "
    "(2-3 câu, xưng 'bạn'), cụ thể, khích lệ, không hứa hẹn quá. Chỉ trả về JSON: {\"note\": \"...\"}"
)


def _profile(db, user_id: str) -> dict:
    rows = db.table("profiles").select("jlpt_goal, exam_date, daily_minutes, created_at").eq("id", user_id).limit(1).execute().data
    return rows[0] if rows else {}


def _as_date(v) -> date | None:
    if not v:
        return None
    try:
        return date.fromisoformat(str(v)[:10])
    except ValueError:
        return None


def compute(user_id: str) -> dict:
    """Tính kế hoạch (thuần số liệu, chưa có lời nhắn AI, chưa lưu)."""
    db = get_admin_client()
    today = today_vn()
    since = (today - timedelta(days=13)).isoformat()
    def mistakes_with_skill():
        # sổ tay lỗi sai rồi kỹ năng của các câu đó, nối tiếp trong một luồng (chạy cùng lúc với việc dựng lộ trình)
        rows = db.table("mistake_items").select("question_id").eq("user_id", user_id).is_("resolved_at", "null").execute().data
        if not rows:
            return rows, []
        return rows, db.table("questions").select("id, skill").in_("id", [m["question_id"] for m in rows]).execute().data

    jobs = [
        run_async(lambda: _profile(db, user_id)),
        run_async(lambda: db.table("study_days").select("day, minutes").eq("user_id", user_id).gte("day", since).execute().data),
        run_async(mistakes_with_skill),
        run_async(lambda: db.table("srs_items").select("due_at").eq("user_id", user_id).execute().data),
    ]
    # build_roadmap tự chạy song song bên trong, nên gọi ở luồng chính để không lồng parallel trong parallel
    roadmap = build_roadmap(user_id)
    prof, days, (mistakes, mistake_qs), srs_items = [j.result() for j in jobs]
    lessons = [lsn for m in roadmap["milestones"] for lsn in m["lessons"]]
    remaining = [lsn for lsn in lessons if not lsn["is_completed"]]
    done = len(lessons) - len(remaining)

    # Thói quen thật 14 ngày; người mới (chưa đủ 3 ngày) thì giả định học đều 5/7 ngày
    active_days = len({d["day"] for d in days if (d.get("minutes") or 0) > 0})
    minutes_14 = sum(d.get("minutes") or 0 for d in days)
    joined = _as_date(prof.get("created_at")) or today
    new_user = (today - joined).days < 3 and active_days < 3
    consistency = 5 / 7 if new_user else max(0.3, min(1.0, active_days / 14))

    # Ôn tập trước, phần còn lại học bài mới
    now = datetime.now(timezone.utc)
    due = sum(1 for i in srs_items if i.get("due_at") and datetime.fromisoformat(str(i["due_at"]).replace("Z", "+00:00")) <= now)
    daily = int(prof.get("daily_minutes") or 30)
    review = int(min(max(5, round((due + len(mistakes)) * 0.4)), round(daily * 0.4)))
    new_minutes = max(5, daily - review)
    lpw = max(1, min(7, math.floor(new_minutes * 7 * consistency / LESSON_MINUTES)))

    weeks_needed = math.ceil(len(remaining) / lpw) if remaining else 0
    eta = today + timedelta(weeks=weeks_needed) if remaining else today
    exam = _as_date(prof.get("exam_date"))
    goal = prof.get("jlpt_goal")
    advice: list[str] = []
    status_, required = "no_exam", None
    if not remaining:
        status_ = "done"
        advice.append(f"Bạn đã đi hết tuyến {roadmap['level']}. Hãy làm đề thi thử để kiểm tra trước khi sang tuyến mới.")
    elif exam and exam > today:
        weeks_left = max(1, (exam - today).days / 7)
        required = math.ceil(len(remaining) / weeks_left)
        if required <= lpw:
            status_ = "on_track"
            spare = (exam - eta).days
            advice.append(f"Theo nhịp hiện tại bạn xong tuyến khoảng {eta.strftime('%d/%m/%Y')}, trước ngày thi {spare} ngày để ôn đề.")
        else:
            status_ = "behind"
            need_minutes = math.ceil(required * LESSON_MINUTES / (7 * consistency)) + review
            advice.append(
                f"Cần khoảng {required} bài mỗi tuần để kịp ngày thi, hiện tại khoảng {lpw} bài. "
                f"Hãy tăng lên khoảng {min(240, need_minutes)} phút mỗi ngày hoặc học đều hơn."
            )
    elif exam and exam <= today:
        advice.append("Ngày thi trong hồ sơ đã qua. Cập nhật ngày thi mới ở trang Hồ sơ để kế hoạch tính lại.")
    if not new_user and active_days < 7 and remaining:
        advice.append(f"14 ngày qua bạn học {active_days} ngày. Học đều mỗi ngày một ít sẽ nhớ lâu hơn học dồn.")
    if due + len(mistakes) > 40:
        advice.append(f"Đang dồn {due} thẻ đến hạn và {len(mistakes)} câu sai. Tuần này ưu tiên ôn tập trước khi học bài mới.")
    if goal and goal != roadmap["level"]:
        advice.append(f"Mục tiêu của bạn là {goal}; hiện mới có tuyến {roadmap['level']}, kế hoạch đang tính theo tuyến này.")

    # Lịch 4 tuần tới
    weeks = []
    start = today
    for w in range(WEEKS_SHOWN):
        chunk = remaining[w * lpw : (w + 1) * lpw]
        weeks.append(
            {
                "week": w + 1,
                "from": (start + timedelta(weeks=w)).isoformat(),
                "to": (start + timedelta(weeks=w, days=6)).isoformat(),
                "lessons": [{k: lsn[k] for k in ("id", "code", "title")} for lsn in chunk],
            }
        )

    # Kỹ năng yếu từ sổ tay lỗi sai
    focus = []
    if mistake_qs:
        for skill, n in Counter(q["skill"] for q in mistake_qs).most_common(3):
            label, link, action = SKILLS.get(skill, (skill, "/so-tay-loi-sai", "Xem lại câu sai"))
            focus.append({"skill": skill, "label": label, "count": n, "action": action, "link": link})

    return {
        "generated_at": now.isoformat(),
        "roadmap": {"code": roadmap["code"], "title": roadmap["title"], "level": roadmap["level"]},
        "goal": {"level": goal, "exam_date": exam.isoformat() if exam else None, "days_left": (exam - today).days if exam else None, "daily_minutes": daily},
        "progress": {"done": done, "total": len(lessons), "remaining": len(remaining)},
        "habit": {"active_days_14": active_days, "minutes_14": minutes_14, "consistency": round(consistency, 2), "new_user": new_user},
        "daily": {"review": review, "new": new_minutes, "total": daily},
        "pace": {"lessons_per_week": lpw, "required_per_week": required},
        "eta": eta.isoformat() if remaining else None,
        "status": status_,
        "advice": advice,
        "weeks": weeks,
        "focus": focus,
        "due": {"cards": due, "mistakes": len(mistakes)},
        "completed_ids": [lsn["id"] for lsn in lessons if lsn["is_completed"]],
    }


def _changes(old: dict | None, new: dict) -> list[str]:
    if not old:
        return ["Kế hoạch đầu tiên được tạo từ mục tiêu và kết quả học hiện tại của bạn."]
    out = []
    d = new["progress"]["done"] - old.get("progress", {}).get("done", 0)
    if d > 0:
        out.append(f"Từ lần trước bạn đã xong thêm {d} bài.")
    a, b = old.get("pace", {}).get("lessons_per_week"), new["pace"]["lessons_per_week"]
    if a and a != b:
        out.append(f"Nhịp học đổi từ {a} lên {b} bài mỗi tuần." if b > a else f"Nhịp học giảm từ {a} xuống {b} bài mỗi tuần cho vừa sức.")
    if old.get("eta") and new.get("eta") and old["eta"] != new["eta"]:
        out.append(f"Ngày dự kiến xong tuyến đổi từ {_vn(old['eta'])} sang {_vn(new['eta'])}.")
    if old.get("status") != new["status"] and new["status"] in ("on_track", "behind"):
        out.append("Bạn đang kịp tiến độ thi." if new["status"] == "on_track" else "Bạn đang chậm so với ngày thi, kế hoạch đã điều chỉnh.")
    if old.get("daily", {}).get("review") != new["daily"]["review"]:
        out.append(f"Thời gian ôn tập mỗi ngày chỉnh thành {new['daily']['review']} phút theo số thẻ đến hạn.")
    return out or ["Không có thay đổi lớn so với tuần trước. Cứ giữ nhịp này nhé."]


def _vn(iso: str) -> str:
    return date.fromisoformat(iso[:10]).strftime("%d/%m/%Y")


def _note(db, user_id: str, plan: dict, later: list | None = None) -> tuple[str, bool]:
    """later: danh sách để nhận việc ghi nhật ký, người gọi chạy song song với việc khác. Không truyền thì ghi ngay."""
    started = common.now_ms()
    summary = (
        f"Đã xong {plan['progress']['done']}/{plan['progress']['total']} bài tuyến {plan['roadmap']['level']}. "
        f"14 ngày học {plan['habit']['active_days_14']} ngày, {plan['habit']['minutes_14']} phút. "
        f"Nhịp {plan['pace']['lessons_per_week']} bài/tuần, trạng thái: {plan['status']}. "
        f"Kỹ năng yếu: {', '.join(f['label'] for f in plan['focus']) or 'chưa rõ'}. Đến hạn ôn: {plan['due']['cards']} thẻ."
    )
    try:
        data = common.ask_json(db, user_id, "plan", "plan", NOTE_SYSTEM, summary, max_tokens=300,
                               check=lambda d: isinstance(d, dict) and isinstance(d.get("note"), str) and 10 < len(d["note"]) < 500)
    except HTTPException:  # hết lượt AI hôm nay: dùng lời nhắn soạn sẵn
        data = None
    if data:
        return data["note"].strip(), True
    def write_log():
        common.log(db, user_id, "plan", "fallback", started)

    if later is None:
        write_log()
    else:
        later.append(write_log)
    if plan["status"] == "done":
        return "Chúc mừng bạn đã đi hết tuyến! Làm vài đề thi thử để chắc kiến thức nhé.", False
    first = plan["weeks"][0]["lessons"]
    nxt = f"Tuần này bắt đầu từ {first[0]['title']}." if first else ""
    return f"Mỗi ngày ôn {plan['daily']['review']} phút rồi học bài mới {plan['daily']['new']} phút. {nxt}".strip(), False


def get_plan(user_id: str, refresh: bool = False) -> dict:
    db = get_admin_client()
    # Đọc kế hoạch đã lưu cùng lúc với việc tính số liệu mới (trước đây đọc xong mới tính)
    pending = run_async(lambda: common.get_items(user_id, "plan", "current"))
    cur = compute(user_id)
    saved = pending.result()
    old = saved[0]["content"] if saved else None
    # Đã đổi tuyến (ví dụ N5 -> N4) thì kế hoạch cũ không còn dùng được: lập mới ngay, không chờ hết tuần
    switched = bool(old) and (old.get("roadmap") or {}).get("code") != cur["roadmap"]["code"]
    fresh = old and not switched and not refresh and old.get("generated_at") and (
        datetime.now(timezone.utc) - datetime.fromisoformat(old["generated_at"])
    ).days < REFRESH_DAYS
    if fresh:
        # số liệu tiến độ luôn cập nhật, phần kế hoạch giữ nguyên tới kỳ tối ưu tiếp theo
        done = set(cur["completed_ids"])
        weeks = [{**w, "lessons": [{**lsn, "done": lsn["id"] in done} for lsn in w["lessons"]]} for w in old["weeks"]]
        return {**old, "weeks": weeks, "progress": cur["progress"], "due": cur["due"], "next_refresh": _next(old)}
    plan = cur
    if switched:
        plan["changes"] = [f"Bạn đã chuyển sang {plan['roadmap']['title']}. Kế hoạch được lập mới cho tuyến này."]
    else:
        plan["changes"] = _changes(old, plan)
    later: list = []
    plan["note"], plan["ai_generated"] = _note(db, user_id, plan, later)
    plan["next_refresh"] = _next(plan)
    item_id = saved[0].get("id") if saved else None

    def save() -> bool:
        try:
            common.save_item(user_id, "plan", "current", plan, item_id=item_id)
            return True
        except HTTPException:
            return False

    # Lưu kế hoạch và ghi nhật ký cùng lúc
    saved_ok = parallel(save, *later)[0]
    if not saved_ok:
        plan["unsaved"] = True  # chưa chạy migration 003: vẫn trả kế hoạch, chỉ là không nhớ được lần sau
    return plan


def _next(plan: dict) -> str:
    return (datetime.fromisoformat(plan["generated_at"]) + timedelta(days=REFRESH_DAYS)).date().isoformat()
