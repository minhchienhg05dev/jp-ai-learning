"""AI Smart Review - ôn tập ngắt quãng (UC22, FR-33, BR19, BR20).

Mô hình nhớ: mỗi thẻ có độ ổn định S (số ngày nhớ được với xác suất 90%). Xác suất còn nhớ sau t ngày
R = 0.9 ^ (t / S). Phiên ôn ưu tiên thẻ có R thấp nhất (sắp quên) và câu trong Sổ tay lỗi sai.
Tự đánh giá 4 mức (Quên / Khó / Tốt / Dễ) cập nhật S và ngày ôn kế tiếp. Thẻ mới đi theo lịch dự phòng
1 - 3 - 7 - 14 - 30 ngày (BR19) cho tới khi có đủ lịch sử. Không cần gọi AI ngoài nên luôn chạy được.
"""
import math
import random
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status

from app.core.security import CurrentUser
from app.core.supabase import get_admin_client, parallel
from app.modules.progress import activity

FALLBACK_DAYS = [1, 3, 7, 14, 30]  # lịch dự phòng
RATINGS = ("again", "hard", "good", "easy")
MATURE_DAYS = 21  # S từ 21 ngày trở lên coi là "đã thuộc" (dashboard)
RELEARN_MINUTES = 10
ITEM_TABLE = {"vocabulary": "vocabulary", "kanji": "kanji", "grammar": "grammar_points"}
# loại thẻ người học tự thêm: nội dung nằm trong ai_items (sổ từ, câu nghe chép sai)
OWN_TYPES = {"note": "word", "sentence": "sentence"}
PART_TO_TYPE = {"vocab": "vocabulary", "kanji": "kanji", "grammar": "grammar"}


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _parse(ts) -> datetime | None:
    if not ts:
        return None
    return datetime.fromisoformat(str(ts).replace("Z", "+00:00"))


def retrievability(item: dict, now: datetime | None = None) -> float:
    """Xác suất còn nhớ ước lượng (0..1). Thẻ chưa ôn lần nào coi như 0.5."""
    now = now or _now()
    last, s = _parse(item.get("last_reviewed_at")), float(item.get("stability") or 0)
    if not last or s <= 0:
        return 0.5
    days = max((now - last).total_seconds() / 86400, 0)
    return 0.9 ** (days / s)


def schedule(item: dict, rating: str, now: datetime | None = None) -> dict:
    """Tính trạng thái mới của thẻ sau một lần tự đánh giá."""
    if rating not in RATINGS:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Mức đánh giá không hợp lệ")
    now = now or _now()
    reps, lapses = int(item.get("reps") or 0), int(item.get("lapses") or 0)
    s = float(item.get("stability") or 0)
    d = float(item.get("difficulty") or 5)  # 1 dễ .. 10 khó

    if rating == "again":
        lapses += 1
        d = min(10, d + 1)
        s = max(0.5, s * 0.3) if s else 0
        due = now + timedelta(minutes=RELEARN_MINUTES)
        reps_out = 0
    else:
        d = {"hard": min(10, d + 0.5), "good": d, "easy": max(1, d - 0.7)}[rating]
        if reps < len(FALLBACK_DAYS) and s < FALLBACK_DAYS[min(reps, len(FALLBACK_DAYS) - 1)]:
            # còn non: đi theo lịch dự phòng, Khó lùi một nấc, Dễ tiến một nấc
            step = reps + {"hard": -1, "good": 0, "easy": 1}[rating]
            s = float(FALLBACK_DAYS[max(0, min(step, len(FALLBACK_DAYS) - 1))])
        else:
            factor = {"hard": 1.2, "good": 2.5, "easy": 3.5}[rating] * (1.15 - d * 0.03)
            r = retrievability(item, now)
            s = s * max(1.1, factor * (1 + (0.9 - r)))  # nhớ được khi đã gần quên thì tăng mạnh hơn
        s = min(s, 365.0)
        due = now + timedelta(days=s)
        reps_out = reps + 1

    return {
        "stability": round(s, 3),
        "difficulty": round(d, 2),
        "reps": reps_out,
        "lapses": lapses,
        "due_at": due.isoformat(),
        "last_reviewed_at": now.isoformat(),
    }


# ---------------------------------------------------------------- đưa mục vào lịch ôn
def enroll_lesson_part(user_id: str, lesson_id: str, part: str) -> int:
    """Học xong phần Từ vựng / Kanji / Ngữ pháp của bài thì các mục đó vào lịch ôn, lần ôn đầu vào ngày mai."""
    item_type = PART_TO_TYPE.get(part)
    if not item_type:
        return 0
    db = get_admin_client()
    ids = [r["id"] for r in db.table(ITEM_TABLE[item_type]).select("id").eq("lesson_id", lesson_id).execute().data]
    if not ids:
        return 0
    have = {
        r["item_id"]
        for r in db.table("srs_items").select("item_id").eq("user_id", user_id).eq("item_type", item_type).in_("item_id", ids).execute().data
    }
    due = (_now() + timedelta(hours=20)).isoformat()
    rows = [{"user_id": user_id, "item_type": item_type, "item_id": i, "due_at": due, "reps": 0, "lapses": 0} for i in ids if i not in have]
    if rows:
        db.table("srs_items").insert(rows).execute()
    return len(rows)


def enroll_own(user_id: str, item_type: str, item_id: str, hours: int = 20) -> bool:
    """Đưa một từ trong sổ từ / câu nghe chép sai vào lịch ôn. Đã có thì thôi. Trả về True nếu vừa thêm."""
    db = get_admin_client()
    try:
        have = db.table("srs_items").select("id").eq("user_id", user_id).eq("item_type", item_type).eq("item_id", item_id).limit(1).execute().data
        if have:
            return False
        due = (_now() + timedelta(hours=hours)).isoformat()
        db.table("srs_items").insert({"user_id": user_id, "item_type": item_type, "item_id": item_id, "due_at": due, "reps": 0, "lapses": 0}).execute()
        return True
    except Exception:  # chưa chạy migration 004: vẫn lưu được sổ từ, chỉ chưa vào lịch ôn
        return False


def unenroll_own(user_id: str, item_type: str, item_id: str) -> None:
    try:
        get_admin_client().table("srs_items").delete().eq("user_id", user_id).eq("item_type", item_type).eq("item_id", item_id).execute()
    except Exception:
        pass


# ---------------------------------------------------------------- nội dung thẻ
def _fetch(db, t: str, ids: list[str]) -> list[dict]:
    if t in OWN_TYPES:
        return db.table("ai_items").select("*").in_("id", ids).execute().data
    return db.table(ITEM_TABLE[t]).select("*").in_("id", ids).execute().data


def _content_jobs(db, items: list[dict]) -> dict:
    """Mỗi loại thẻ một truy vấn nội dung (chưa chạy), để gửi chung đợt với các truy vấn khác."""
    by_type: dict[str, list[str]] = {}
    for it in items:
        by_type.setdefault(it["item_type"], []).append(it["item_id"])
    return {t: (lambda t=t, ids=ids: _fetch(db, t, ids)) for t, ids in by_type.items()}


def _build_cards(items: list[dict], results: dict[str, list[dict]]) -> list[dict]:
    """Dựng thẻ theo đúng thứ tự items từ nội dung đã đọc (results: loại thẻ -> các dòng nội dung)."""
    content = {(t, r["id"]): r for t, rows in results.items() for r in rows}

    out = []
    for it in items:
        c = content.get((it["item_type"], it["item_id"]))
        if not c:
            continue
        card = {
            "item_type": it["item_type"],
            "item_id": it["item_id"],
            "reps": it.get("reps") or 0,
            "recall": round(retrievability(it), 2),
            "is_new": not it.get("last_reviewed_at"),
        }
        if it["item_type"] == "vocabulary":
            # đổi chiều hỏi để không học thuộc mặt thẻ: lần chẵn nhìn chữ Nhật, lần lẻ nhìn nghĩa
            card.update(
                mode="recall" if card["reps"] % 2 else "recognize",
                front={"jp": c["word"], "furigana": c.get("furigana")},
                back={"meaning": c["meaning_vi"], "han_viet": c.get("han_viet"), "example_ja": c.get("example_ja"), "example_vi": c.get("example_vi")},
            )
        elif it["item_type"] == "note":
            w = c.get("content") or {}
            card.update(
                mode="recall" if card["reps"] % 2 else "recognize",
                front={"jp": c["key"], "furigana": w.get("r") or None},
                back={"meaning": w.get("vi") or "", "level": w.get("level")},
            )
        elif it["item_type"] == "sentence":
            # nghe câu, tự nói lại nghĩa trong đầu rồi lật xem chữ và nghĩa
            x = c.get("content") or {}
            card.update(
                mode="listen",
                front={"jp": x.get("ja") or c["key"], "audio": x.get("kana") or x.get("ja") or c["key"]},
                back={"meaning": x.get("vi") or "", "story": x.get("story")},
            )
        elif it["item_type"] == "kanji":
            card.update(
                mode="recognize",
                front={"jp": c["character"]},
                back={"meaning": c["meaning_vi"], "han_viet": c.get("han_viet"), "on": c.get("on_reading"), "kun": c.get("kun_reading")},
            )
        else:
            ex = (c.get("examples") or [{}])[0]
            card.update(
                mode="recognize",
                front={"jp": c["pattern"]},
                back={"meaning": c["meaning_vi"], "example_ja": ex.get("ja"), "example_vi": ex.get("vi")},
            )
        out.append(card)
    return out


def _open_mistakes(db, user_id: str) -> list[dict]:
    """Các câu trong sổ tay lỗi sai chưa sửa được."""
    return db.table("mistake_items").select("*").eq("user_id", user_id).is_("resolved_at", "null").execute().data


def _pick_mistakes(rows: list[dict], limit: int) -> list[dict]:
    """Câu sổ tay đưa vào phiên: sai nhiều lần trước, sai lâu rồi trước; tối đa limit câu."""
    return sorted(rows, key=lambda r: (-int(r.get("wrong_count") or 1), str(r.get("last_wrong_at") or "")))[:limit]


def _mistake_cards(picked: list[dict], questions: list[dict]) -> list[dict]:
    """Thẻ câu hỏi cho các câu sổ tay đã chọn; câu hỏi không còn (đã xoá) thì bỏ qua."""
    qs = {q["id"]: q for q in questions}
    out = []
    for r in picked:
        q = qs.get(r["question_id"])
        if not q:
            continue
        opts = [{"key": o["key"], "text": o["text"]} for o in q["options"]]
        random.shuffle(opts)  # đổi thứ tự phương án để không nhớ vị trí
        out.append(
            {
                "item_type": "question",
                "item_id": q["id"],
                "mode": "choice",
                "wrong_count": r.get("wrong_count") or 1,
                "correct_streak": r.get("correct_streak") or 0,
                "front": {"question": q["question_text"], "options": opts},
                # Đáp án gửi kèm để trang ôn hiện kết quả ngay, không chờ chấm. Không lộ thêm gì: trang Sổ tay lỗi sai
                # (/quiz/mistakes) vốn trả đáp án và giải thích của đúng các câu này. Server vẫn chấm và ghi sổ ở /srs/review.
                "answer": {
                    "correct_key": q["correct_key"],
                    "explanation": q["explanation"],
                    "options": [{"key": o["key"], "text": o["text"], "explain": o.get("explain")} for o in q["options"]],
                },
            }
        )
    return out


def _profile(db, user_id: str) -> dict:
    """Số phút học mỗi ngày (cỡ phiên) và chuỗi ngày học, đọc chung một lượt."""
    rows = db.table("profiles").select("daily_minutes, streak_count, streak_date, longest_streak").eq("id", user_id).limit(1).execute().data
    return rows[0] if rows else {}


def _session_size(profile: dict) -> int:
    minutes = int(profile.get("daily_minutes") or 30)
    return max(15, min(150, minutes * 2))  # khoảng nửa thời gian học dành cho ôn, mỗi thẻ ~15 giây


def streak_after_session(profile: dict, today=None) -> dict:
    """Chuỗi ngày sẽ là bao nhiêu nếu hôm nay xong một phiên ôn (đúng quy tắc activity._bump_streak, giờ Việt Nam).
    Màn kết quả hiện ngay số này, không phải chờ /srs/finish lưu xong."""
    today = today or activity.today_vn()
    d = profile.get("streak_date")
    last = datetime.fromisoformat(str(d)[:10]).date() if d else None
    count = int(profile.get("streak_count") or 0)
    if last == today:
        streak = count
    elif last == today - timedelta(days=1):
        streak = count + 1
    else:
        streak = 1
    return {"streak": streak, "longest_streak": max(streak, int(profile.get("longest_streak") or 0))}


def today(user: CurrentUser, lesson_id: str | None = None, extra: bool = False) -> dict:
    """Bộ thẻ hôm nay: thẻ đến hạn xếp theo xác suất nhớ tăng dần, xen câu trong sổ tay lỗi sai.
    lesson_id: ôn tự chọn theo bài (A1). extra: ôn thêm 10 mục chưa đến hạn (A2)."""
    # Mỗi truy vấn là một lượt đi Supabase (~0,3-1 s). Trước đây 5-6 lượt nối tiếp; giờ 2 đợt, mỗi đợt gửi cùng lúc:
    # đợt 1: lịch ôn + hồ sơ + (sổ tay lỗi sai | id nội dung của bài); đợt 2: nội dung thẻ + câu hỏi lỗi sai.
    db = get_admin_client()
    now = _now()
    first = [
        lambda: db.table("srs_items").select("*").eq("user_id", user.id).execute().data,
        lambda: _profile(db, user.id),
    ]
    if lesson_id:
        first += [
            lambda t=t, table=table: [(t, r["id"]) for r in db.table(table).select("id").eq("lesson_id", lesson_id).execute().data]
            for t, table in ITEM_TABLE.items()
        ]
    elif not extra:
        first.append(lambda: _open_mistakes(db, user.id))
    all_items, profile, *rest = parallel(*first)
    size = _session_size(profile)

    picked, mistakes_total = [], 0
    if lesson_id:
        ids = {pair for rows in rest for pair in rows}
        pool = [i for i in all_items if (i["item_type"], i["item_id"]) in ids]
        pool.sort(key=retrievability)
        candidates = pool[:size]
    elif extra:
        pool = [i for i in all_items if _parse(i["due_at"]) > now]
        pool.sort(key=retrievability)
        candidates = pool[:10]
    else:
        due = [i for i in all_items if _parse(i["due_at"]) <= now]
        due.sort(key=lambda i: (retrievability(i, now), _parse(i["due_at"])))
        mistakes_total = len(rest[0])
        picked = _pick_mistakes(rest[0], limit=max(3, size // 5))
        # Số thẻ thường = size - số câu lỗi sai còn tồn tại, chưa biết trước đợt 2, nên đọc dư nội dung (due[:size]) rồi cắt.
        candidates = due[:size]

    jobs = _content_jobs(db, candidates)
    calls = list(jobs.values())
    if picked:
        calls.append(lambda: db.table("questions").select("*").in_("id", [r["question_id"] for r in picked]).execute().data)
    out = parallel(*calls) if calls else []
    results = dict(zip(jobs, out[: len(jobs)]))
    mistakes = _mistake_cards(picked, out[len(jobs)] if picked else [])
    chosen = candidates if (lesson_id or extra) else candidates[: max(0, size - len(mistakes))]

    cards = _build_cards(chosen, results)
    # xen câu lỗi sai vào giữa các thẻ cho đỡ đơn điệu
    for i, m in enumerate(mistakes):
        cards.insert(min(len(cards), (i + 1) * 4), m)

    due_total = sum(1 for i in all_items if _parse(i["due_at"]) <= now)
    return {
        "cards": cards,
        "summary": {
            "due": due_total,
            "in_session": len(cards),
            "mistakes": len(mistakes),
            "mistakes_total": mistakes_total,  # cả sổ tay (huy hiệu menu đếm số này), mỗi phiên chỉ lấy tối đa 1/5 số thẻ
            "total_items": len(all_items),
            "minutes": max(1, math.ceil(len(cards) * 15 / 60)),
        },
        "forecast": forecast(all_items, now),
        "streak_preview": streak_after_session(profile),
    }


def due_count(user_id: str) -> dict:
    """Số mục đến hạn (thẻ + câu trong sổ tay lỗi sai) cho huy hiệu trên menu."""
    db = get_admin_client()
    now = _now()
    items, mistakes = parallel(
        lambda: db.table("srs_items").select("due_at").eq("user_id", user_id).execute().data,
        lambda: db.table("mistake_items").select("question_id").eq("user_id", user_id).is_("resolved_at", "null").execute().data,
    )
    return {"due": sum(1 for i in items if _parse(i["due_at"]) <= now), "mistakes": len(mistakes)}


def forecast(items: list[dict], now: datetime | None = None, days: int = 7) -> list[dict]:
    now = now or _now()
    vn = activity.VN_TZ
    start = now.astimezone(vn).date()
    out = []
    for k in range(days):
        d = start + timedelta(days=k)
        n = sum(1 for i in items if (_parse(i["due_at"]).astimezone(vn).date() <= d if k == 0 else _parse(i["due_at"]).astimezone(vn).date() == d))
        out.append({"day": d.isoformat(), "count": n})
    return out


# ---------------------------------------------------------------- trả lời
def review(user: CurrentUser, item_type: str, item_id: str, session_id: str, rating: str | None, chosen_key: str | None) -> dict:
    db = get_admin_client()
    if item_type == "question":
        return _review_question(db, user, item_id, session_id, chosen_key)

    rows = db.table("srs_items").select("*").eq("user_id", user.id).eq("item_type", item_type).eq("item_id", item_id).limit(1).execute().data
    if not rows:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Thẻ không có trong lịch ôn của bạn")
    new = schedule(rows[0], rating or "")
    db.table("srs_items").update(new).eq("id", rows[0]["id"]).execute()
    activity.record(user.id, reviews=1)
    return {"item_id": item_id, "next_due_at": new["due_at"], "interval_days": new["stability"] if rating != "again" else 0}


def _review_question(db, user: CurrentUser, question_id: str, session_id: str, chosen_key: str | None) -> dict:
    # dùng lại quy tắc sổ tay lỗi sai của module quiz (BR19), phiên ôn là một "lượt" riêng
    from app.modules.quiz.service import RESOLVE_STREAK, _mistake_write

    q_rows = db.table("questions").select("*").eq("id", question_id).limit(1).execute().data
    if not q_rows:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Không tìm thấy câu hỏi")
    q = q_rows[0]
    m_rows = db.table("mistake_items").select("*").eq("user_id", user.id).eq("question_id", question_id).limit(1).execute().data
    ok = chosen_key == q["correct_key"]
    write = _mistake_write(db, user.id, session_id, question_id, ok, m_rows[0] if m_rows else None)
    if write:
        write()
    after = db.table("mistake_items").select("*").eq("user_id", user.id).eq("question_id", question_id).limit(1).execute().data
    after = after[0] if after else {}
    activity.record(user.id, reviews=1)
    return {
        "item_id": question_id,
        "is_correct": ok,
        "correct_key": q["correct_key"],
        "explanation": q["explanation"],
        "options": [{"key": o["key"], "text": o["text"], "explain": o.get("explain")} for o in q["options"]],
        "correct_streak": after.get("correct_streak", 0),
        "resolved": bool(after.get("resolved_at")),
        "need": RESOLVE_STREAK,
    }


def finish(user: CurrentUser, reviewed: int) -> dict:
    """Kết thúc phiên: tính là 1 phiên Smart Review cho chuỗi ngày học (BR20)."""
    if reviewed > 0:
        activity.record(user.id, session_done=True)
    rows = get_admin_client().table("profiles").select("streak_count, streak_date, longest_streak").eq("id", user.id).limit(1).execute().data
    p = rows[0] if rows else {}
    return {"streak": activity.current_streak(p), "longest_streak": p.get("longest_streak") or 0}


def stats(user_id: str) -> dict:
    """Số thẻ theo loại và mức thuộc, dùng cho dashboard tiến độ."""
    items = get_admin_client().table("srs_items").select("*").eq("user_id", user_id).execute().data
    out: dict[str, dict] = {}
    for t in ("vocabulary", "kanji", "grammar", "note", "sentence"):
        mine = [i for i in items if i["item_type"] == t]
        out[t] = {
            "total": len(mine),
            "mature": sum(1 for i in mine if float(i.get("stability") or 0) >= MATURE_DAYS),
            "learning": sum(1 for i in mine if 0 < float(i.get("stability") or 0) < MATURE_DAYS),
            "new": sum(1 for i in mine if not i.get("last_reviewed_at")),
        }
    return out
