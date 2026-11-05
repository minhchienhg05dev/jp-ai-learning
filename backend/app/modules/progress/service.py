"""Dashboard tiến độ học viên (UC14, FR-20)."""
import threading
import time
from datetime import timedelta

from app.core.security import CurrentUser
from app.core.supabase import get_admin_client, parallel
from app.modules.progress import activity

HEATMAP_DAYS = 18 * 7
SKILL_NAMES = {"vocabulary": "Từ vựng", "kanji": "Kanji", "grammar": "Ngữ pháp", "reading": "Đọc hiểu", "listening": "Nghe hiểu"}

# Mỗi người tối đa 1 phút cho mỗi 50 giây thực, chống gửi dồn
_last_ping: dict[str, float] = {}
_lock = threading.Lock()


def ping(user: CurrentUser) -> dict:
    now = time.monotonic()
    with _lock:
        if now - _last_ping.get(user.id, 0) < 50:
            return {"counted": False}
        _last_ping[user.id] = now
    row = activity.record(user.id, minutes=1)
    return {"counted": True, "today_minutes": row["minutes"]}


def overview(user: CurrentUser) -> dict:
    from app.modules.learning.service import build_roadmap
    from app.modules.srs.service import stats as srs_stats

    db = get_admin_client()
    since = (activity.today_vn() - timedelta(days=HEATMAP_DAYS)).isoformat()
    profile, days, attempts, mistakes, srs, roadmap = parallel(
        lambda: (db.table("profiles").select("*").eq("id", user.id).limit(1).execute().data or [{}])[0],
        lambda: db.table("study_days").select("*").eq("user_id", user.id).gte("day", since).execute().data,
        lambda: db.table("quiz_attempts").select("*").eq("user_id", user.id).order("started_at", desc=True).execute().data,
        lambda: db.table("mistake_items").select("resolved_at").eq("user_id", user.id).execute().data,
        lambda: srs_stats(user.id),
        lambda: _safe_roadmap(build_roadmap, user.id),
    )

    finished = [a for a in attempts if a.get("finished_at")]
    # Độ chính xác theo kỹ năng: gộp mọi câu đã trả lời trong các bài đã nộp
    skills = []
    ids = [a["id"] for a in finished]
    if ids:
        answers = db.table("attempt_answers").select("question_id, is_correct").in_("attempt_id", ids).execute().data
        qids = list({a["question_id"] for a in answers})
        skill_of = {q["id"]: q["skill"] for q in db.table("questions").select("id, skill").in_("id", qids).execute().data} if qids else {}
        agg: dict[str, list[int]] = {}
        for a in answers:
            s = skill_of.get(a["question_id"])
            if s:
                agg.setdefault(s, [0, 0])
                agg[s][0] += 1 if a["is_correct"] else 0
                agg[s][1] += 1
        skills = [{"skill": k, "name": SKILL_NAMES.get(k, k), "correct": c, "total": t, "ratio": round(c / t, 3)} for k, (c, t) in agg.items()]
        skills.sort(key=lambda s: list(SKILL_NAMES).index(s["skill"]) if s["skill"] in SKILL_NAMES else 99)

    lesson_titles = {}
    lesson_ids = list({a["lesson_id"] for a in finished if a.get("lesson_id")})
    if lesson_ids:
        lesson_titles = {l["id"]: l["title"] for l in db.table("lessons").select("id, title").in_("id", lesson_ids).execute().data}

    today = activity.today_vn().isoformat()
    week_start = (activity.today_vn() - timedelta(days=6)).isoformat()
    return {
        "streak": activity.current_streak(profile),
        "longest_streak": profile.get("longest_streak") or 0,
        "daily_minutes_goal": profile.get("daily_minutes") or 30,
        "time": {
            "today": sum(d["minutes"] for d in days if str(d["day"])[:10] == today),
            "week": sum(d["minutes"] for d in days if str(d["day"])[:10] >= week_start),
            "total": sum(d["minutes"] for d in days),
        },
        "heatmap": [{"day": str(d["day"])[:10], "minutes": d["minutes"], "reviews": d["reviews"], "lessons": d["lessons"]} for d in days],
        "roadmap": roadmap,
        "srs": srs,
        "skills": skills,
        "mistakes": {"open": sum(1 for m in mistakes if not m.get("resolved_at")), "resolved": sum(1 for m in mistakes if m.get("resolved_at"))},
        "history": [
            {
                "id": a["id"],
                "kind": a["kind"],
                "title": lesson_titles.get(a.get("lesson_id")) or {"mock_exam": "Thi thử", "placement": "Test năng lực", "guest": "Test năng lực"}.get(a["kind"], "Bài kiểm tra"),
                "ratio": float(a["correct_ratio"]) if a.get("correct_ratio") is not None else None,
                "passed": a.get("passed"),
                "finished_at": a["finished_at"],
                "score": a.get("score"),
            }
            for a in finished[:12]
        ],
    }


def _safe_roadmap(build, user_id: str) -> dict | None:
    try:
        r = build(user_id)
    except Exception:  # chưa có lộ trình xuất bản
        return None
    lessons = [l for m in r["milestones"] for l in m["lessons"]]
    parts = sum(l["vocab_done"] + l["kanji_done"] + l["grammar_done"] + l["is_completed"] for l in lessons)
    done = sum(1 for l in lessons if l["is_completed"])
    return {
        "title": r["title"],
        "level": r["level"],
        "lessons_total": len(lessons),
        "lessons_done": done,
        "percent": round(100 * done / len(lessons)) if lessons else 0,
        "parts_done": parts,
        "parts_total": len(lessons) * 4,
        "milestones": [{"title": m["title"], "done": sum(1 for l in m["lessons"] if l["is_completed"]), "total": len(m["lessons"])} for m in r["milestones"]],
    }
