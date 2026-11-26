"""Test năng lực: khách vãng lai (UC02, FR-03) và test đầu vào của học viên (UC16, FR-22, FR-23, FR-24).

Một bộ máy thích ứng dùng chung: ước lượng θ = "đã vững tới bài thứ mấy" trên lộ trình. Trả lời đúng thì câu sau
lấy từ bài xa hơn, sai thì lùi lại; bước nhảy nhỏ dần nên θ hội tụ. Chỉ dùng câu hỏi đã xuất bản (BR14).
Không gọi AI ngoài: luôn chạy được, kết quả giải thích được (lý do đề xuất nằm ngay trong kết quả).

- Khách: 20 câu, 15 phút, tối đa 3 lượt mỗi thiết bị trong 24 giờ.
- Học viên: 20 - 30 câu, tối đa 30 phút, phiên giữ trong 24 giờ; kết quả đề xuất ga bắt đầu, chỉ áp dụng khi
  học viên đồng ý (mở khoá các ga trước đó).
"""
import random
from datetime import timedelta

from fastapi import HTTPException, status

from app.core.security import CurrentUser
from app.core.supabase import get_admin_client
from app.modules.exam.bank import bank, lesson_order, now_utc, parse_ts, public, questions_by_id, reviewed

GUEST = {"kind": "guest", "min": 20, "max": 20, "minutes": 15}
PLACEMENT = {"kind": "placement", "min": 20, "max": 30, "minutes": 30}
GUEST_LIMIT = 3
SKILL_NAMES = {"vocabulary": "Từ vựng", "kanji": "Kanji", "grammar": "Ngữ pháp", "reading": "Đọc hiểu", "listening": "Nghe hiểu"}


def _cfg(kind: str) -> dict:
    return GUEST if kind == "guest" else PLACEMENT


def _pick(qs: list[dict], asked: set[str], theta: float, last_skill: str | None) -> dict | None:
    pool = [q for q in qs if q["id"] not in asked]
    if not pool:
        return None
    # gần θ nhất, ưu tiên đổi kỹ năng so với câu trước, chọn ngẫu nhiên trong vài câu gần nhất
    pool.sort(key=lambda q: (abs(q["lesson_idx"] - theta) + (0.6 if q.get("skill") == last_skill else 0), random.random()))
    return random.choice(pool[:3])


def _get(db, attempt_id: str, user: CurrentUser | None, device: str | None) -> dict:
    rows = db.table("quiz_attempts").select("*").eq("id", attempt_id).limit(1).execute().data
    if not rows or rows[0]["kind"] not in ("guest", "placement"):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Không tìm thấy lượt test")
    a = rows[0]
    if a["kind"] == "placement" and (not user or a["user_id"] != user.id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Không tìm thấy lượt test")
    if a["kind"] == "guest" and a["state"].get("device") != device:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Không tìm thấy lượt test")
    return a


def _view(db, a: dict) -> dict:
    """Trạng thái gửi cho trình duyệt: câu hiện tại (không có đáp án), số câu đã làm, giờ hết hạn theo máy chủ."""
    st = a["state"]
    out = {
        "attempt_id": a["id"],
        "kind": a["kind"],
        "answered": len(st["answers"]),
        "min_questions": st["min"],
        "max_questions": st["max"],
        "deadline_at": a["deadline_at"],
        "server_now": now_utc().isoformat(),
        "finished": bool(a.get("finished_at")),
    }
    if a.get("finished_at"):
        out["result"] = a.get("score")
    elif st.get("current"):
        q = questions_by_id(db, [st["current"]]).get(st["current"])
        out["question"] = public(q) if q else None
    return out


def start(kind: str, user: CurrentUser | None, device: str | None) -> dict:
    db = get_admin_client()
    cfg = _cfg(kind)
    now = now_utc()
    since = (now - timedelta(hours=24)).isoformat()

    if kind == "guest":
        if not device:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Thiếu mã thiết bị")
        recent = db.table("quiz_attempts").select("id, state").eq("kind", "guest").gte("started_at", since).execute().data
        if sum(1 for r in recent if (r.get("state") or {}).get("device") == device) >= GUEST_LIMIT:
            raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Thiết bị này đã làm 3 lượt test trong 24 giờ. Đăng ký tài khoản để làm test đầu vào đầy đủ.")
    else:
        # FR-22: lưu phiên 24 giờ, mở lại thì làm tiếp
        open_rows = db.table("quiz_attempts").select("*").eq("user_id", user.id).eq("kind", "placement").gte("started_at", since).execute().data
        for a in open_rows:
            if not a.get("finished_at") and parse_ts(a["deadline_at"]) > now:
                return _view(db, a)

    qs, order = bank(db, "N5")
    if len(qs) < cfg["min"]:
        raise HTTPException(status.HTTP_409_CONFLICT, "Ngân hàng câu hỏi chưa đủ để làm test, vui lòng quay lại sau")
    n = len(order)
    theta = max(1.0, n / 3)
    first = _pick(qs, set(), theta, None)
    state = {
        "device": device,
        "theta": theta,
        "step": max(1.0, n / 4),
        "lessons": n,
        "min": cfg["min"],
        "max": min(cfg["max"], len(qs)),
        "answers": [],
        "current": first["id"],
    }
    row = (
        db.table("quiz_attempts")
        .insert(
            {
                "user_id": user.id if user else None,
                "kind": kind,
                "started_at": now.isoformat(),
                "deadline_at": (now + timedelta(minutes=cfg["minutes"])).isoformat(),
                "state": state,
            }
        )
        .execute()
        .data[0]
    )
    return _view(db, row)


def get(attempt_id: str, user: CurrentUser | None, device: str | None) -> dict:
    db = get_admin_client()
    a = _get(db, attempt_id, user, device)
    if not a.get("finished_at") and parse_ts(a["deadline_at"]) < now_utc():
        a = _finish(db, a)  # hết giờ: chấm với các câu đã làm
    return _view(db, a)


def answer(attempt_id: str, user: CurrentUser | None, device: str | None, question_id: str, chosen_key: str | None) -> dict:
    db = get_admin_client()
    a = _get(db, attempt_id, user, device)
    if a.get("finished_at"):
        return _view(db, a)
    if parse_ts(a["deadline_at"]) < now_utc():
        return _view(db, _finish(db, a))
    st = dict(a["state"])
    if question_id != st.get("current"):
        raise HTTPException(status.HTTP_409_CONFLICT, "Câu này đã được trả lời, hãy tải lại trang")

    qs, _ = bank(db, "N5")
    by_id = {q["id"]: q for q in qs}
    q = by_id.get(question_id) or questions_by_id(db, [question_id]).get(question_id)
    ok = chosen_key == q["correct_key"]
    st["answers"] = st["answers"] + [{"q": question_id, "key": chosen_key, "ok": ok, "idx": q.get("lesson_idx", 1), "skill": q.get("skill")}]

    # cập nhật ước lượng: đúng thì tiến, sai thì lùi; bước nhỏ dần sau mỗi 3 câu
    st["theta"] = min(st["lessons"] + 0.5, max(0.5, st["theta"] + (st["step"] if ok else -st["step"])))
    if len(st["answers"]) % 3 == 0:
        st["step"] = max(0.75, st["step"] * 0.7)

    n = len(st["answers"])
    stop = n >= st["max"] or (n >= st["min"] and st["step"] <= 1)
    nxt = None if stop else _pick(list(by_id.values()), {x["q"] for x in st["answers"]}, st["theta"], q.get("skill"))
    st["current"] = nxt["id"] if nxt else None
    db.table("quiz_attempts").update({"state": st}).eq("id", attempt_id).execute()
    a = {**a, "state": st}
    if not nxt:
        a = _finish(db, a)
    return _view(db, a)


def _finish(db, a: dict) -> dict:
    st = a["state"]
    _, order = bank(db, "N5")
    answers = st["answers"]
    n_lessons = st["lessons"] or len(order) or 1
    total = len(answers)
    correct = sum(1 for x in answers if x["ok"])

    # "Đã vững tới bài": bài xa nhất mà tỉ lệ đúng các câu từ đầu tới bài đó vẫn từ 70% trở lên, đối chiếu với θ
    mastered = 0
    for L in range(1, n_lessons + 1):
        upto = [x for x in answers if x["idx"] <= L]
        if upto and sum(x["ok"] for x in upto) / len(upto) >= 0.7:
            mastered = L
    mastered = int(min(mastered, max(0, round(st["theta"] - 0.5))))

    skills = {}
    for x in answers:
        s = skills.setdefault(x["skill"] or "grammar", [0, 0])
        s[0] += x["ok"]
        s[1] += 1
    skill_list = [{"skill": k, "name": SKILL_NAMES.get(k, k), "correct": c, "total": t, "ratio": round(c / t, 3)} for k, (c, t) in skills.items()]
    weakest = min(skill_list, key=lambda s: s["ratio"]) if skill_list else None

    if mastered >= n_lessons:
        band, band_text = "N5+", "Bạn đã vững nội dung N5 hiện có. Tuyến N4 đang được biên soạn."
    elif mastered >= n_lessons * 2 / 3:
        band, band_text = "N5 khá", "Bạn nắm phần lớn N5, chỉ cần ôn những chặng cuối."
    elif mastered >= n_lessons / 3:
        band, band_text = "N5 cơ bản", "Bạn đã có nền tảng, nên đi tiếp từ giữa tuyến N5."
    elif mastered >= 1:
        band, band_text = "Sơ nhập", "Bạn biết một ít, nên ôn nhanh các ga đầu rồi đi tiếp."
    else:
        band, band_text = "Mới bắt đầu", "Hãy lên tàu từ ga đầu tiên của tuyến N5."

    start_lesson = next((l for l in order if l["idx"] == min(mastered + 1, len(order))), None) if order else None
    reasons = [f"Trả lời đúng {correct}/{total} câu, các câu khó dần theo thứ tự bài."]
    if mastered:
        reasons.append(f"Tỉ lệ đúng từ 70% trở lên với các câu thuộc bài 1 đến bài {mastered}.")
    if weakest and weakest["total"] >= 3:
        reasons.append(f"Kỹ năng cần chú ý: {weakest['name']} ({round(weakest['ratio'] * 100)}% đúng).")

    detail_q = questions_by_id(db, [x["q"] for x in answers])
    score = {
        "band": band,
        "band_text": band_text,
        "mastered_lessons": mastered,
        "total_lessons": n_lessons,
        "start_lesson": {"id": start_lesson["id"], "code": start_lesson["code"], "title": start_lesson["title"], "idx": start_lesson["idx"]} if start_lesson else None,
        "skills": skill_list,
        "reasons": reasons,
        "correct": correct,
        "total": total,
        "review": [reviewed(detail_q[x["q"]], x["key"]) for x in answers if x["q"] in detail_q],
        "applied": False,
    }
    update = {
        "finished_at": now_utc().isoformat(),
        "total": total,
        "correct": correct,
        "correct_ratio": round(correct / total, 3) if total else 0,
        "passed": mastered > 0,
        "score": score,
    }
    db.table("quiz_attempts").update(update).eq("id", a["id"]).execute()
    return {**a, **update}


def apply(attempt_id: str, user: CurrentUser) -> dict:
    """FR-24: chỉ khi học viên đồng ý mới mở khoá các ga đã vững (đánh dấu hoàn thành, không có điểm)."""
    db = get_admin_client()
    a = _get(db, attempt_id, user, None)
    if not a.get("finished_at"):
        raise HTTPException(status.HTTP_409_CONFLICT, "Lượt test chưa xong")
    score = dict(a["score"])
    if score.get("applied"):
        return score
    _, order = bank(db, "N5")
    to_open = [l for l in order if l["idx"] <= score["mastered_lessons"]]
    if to_open:
        # Đã vững ít nhất một bài ngữ pháp thì chắc chắn đọc được chữ: mở cả chặng chữ cái (migration 005),
        # nếu không các bài vừa mở vẫn bị khoá sau bài chữ cái chưa học.
        to_open = [l for l in lesson_order(db, "N5", include_kana=True) if l.get("kind") == "kana"] + to_open
    done = {
        r["lesson_id"]
        for r in db.table("lesson_progress").select("lesson_id, completed_at").eq("user_id", user.id).execute().data
        if r.get("completed_at")
    }
    now = now_utc().isoformat()
    for l in to_open:
        if l["id"] not in done:
            db.table("lesson_progress").upsert(
                {"user_id": user.id, "lesson_id": l["id"], "completed_at": now, "updated_at": now}, on_conflict="user_id,lesson_id"
            ).execute()
    score["applied"] = True
    db.table("quiz_attempts").update({"score": score}).eq("id", attempt_id).execute()
    return score
