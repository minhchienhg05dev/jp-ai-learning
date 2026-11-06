"""Sinh bộ bài tập ôn từ điểm yếu (UC22.2).

Nguồn điểm yếu: thẻ hay quên (lapses cao, độ nhớ thấp), câu sai chưa gỡ trong sổ tay lỗi sai (lấy các bài chứa
câu đó). Người mới chưa có dữ liệu thì lấy các bài đã mở. Từ đó sinh bài tập trắc nghiệm ngay, không cần AI:
nghĩa của từ, từ theo nghĩa, cách đọc, nghĩa / âm Hán Việt của Kanji, điền mẫu ngữ pháp vào câu ví dụ.
AI bật: viết thêm vài câu mới chưa gặp với chính các từ yếu (có nhãn AI). Câu làm sai được đưa lại vào lịch ôn
hôm nay; mỗi bài làm xong được cộng vào hoạt động học trong ngày.
"""
import random
import re
from datetime import datetime, timezone

from fastapi import HTTPException, status

from app.core.security import CurrentUser
from app.core.supabase import get_admin_client, parallel
from app.modules.ai import common
from app.modules.progress import activity
from app.modules.srs.service import retrievability

MAX_SIZE = 20
AI_SYSTEM = (
    "Bạn là giáo viên tiếng Nhật cho người Việt. Viết câu điền từ mới, tự nhiên, đúng trình độ, dùng ĐÚNG các từ được cho. "
    "Chỉ trả về JSON: {\"items\": [{\"word\": \"<từ trong danh sách>\", \"sentence\": \"<câu tiếng Nhật có đúng một chỗ trống （　）>\", "
    "\"answer\": \"<từ điền vào>\", \"options\": [\"<4 lựa chọn, có đáp án, chỉ một đáp án đúng>\"], \"vi\": \"<dịch câu hoàn chỉnh>\", "
    "\"explain\": \"<vì sao chọn từ đó>\"}]}"
)


def _pick(rows: list[dict], n: int, exclude=None) -> list[dict]:
    pool = [r for r in rows if r is not exclude]
    return random.sample(pool, min(n, len(pool)))


def _options(answer: str, others: list[str]) -> list[str]:
    opts = list(dict.fromkeys([answer] + [o for o in others if o and o != answer]))[:4]
    random.shuffle(opts)
    return opts


def _weak(db, user_id: str) -> dict:
    """Mục yếu theo loại, yếu nhất trước; kèm các bài liên quan."""
    items, mistakes, progress = parallel(
        lambda: db.table("srs_items").select("*").eq("user_id", user_id).execute().data,
        lambda: db.table("mistake_items").select("question_id").eq("user_id", user_id).is_("resolved_at", "null").execute().data,
        lambda: db.table("lesson_progress").select("lesson_id").eq("user_id", user_id).execute().data,
    )
    now = datetime.now(timezone.utc)
    scored = sorted(items, key=lambda i: (retrievability(i, now) - 0.15 * (i.get("lapses") or 0)))
    weak = {"vocabulary": [], "kanji": [], "grammar": []}
    for i in scored:
        if i["item_type"] in weak and (i.get("lapses") or retrievability(i, now) < 0.9):
            weak[i["item_type"]].append(i["item_id"])
    lesson_ids = set()
    if mistakes:
        qs = db.table("questions").select("lesson_id").in_("id", [m["question_id"] for m in mistakes]).execute().data
        lesson_ids |= {q["lesson_id"] for q in qs if q.get("lesson_id")}
    if not any(weak.values()) and not lesson_ids:
        lesson_ids |= {p["lesson_id"] for p in progress}
    return {"ids": weak, "lessons": lesson_ids, "mistakes": len(mistakes)}


def _load(db, weak: dict) -> dict:
    def rows(table, ids, lessons, cols):
        out = {}
        if ids:
            for r in db.table(table).select(cols).in_("id", ids[:40]).execute().data:
                out[r["id"]] = r
        if lessons:
            for r in db.table(table).select(cols).in_("lesson_id", list(lessons)).execute().data:
                out.setdefault(r["id"], r)
        return list(out.values())

    vocab, kanji, grammar = parallel(
        lambda: rows("vocabulary", weak["ids"]["vocabulary"], weak["lessons"], "id, lesson_id, word, furigana, meaning_vi, han_viet"),
        lambda: rows("kanji", weak["ids"]["kanji"], weak["lessons"], "id, lesson_id, character, han_viet, meaning_vi"),
        lambda: rows("grammar_points", weak["ids"]["grammar"], weak["lessons"], "id, lesson_id, pattern, meaning_vi, examples"),
    )
    if len(vocab) < 4:  # cần đủ từ để làm phương án nhiễu
        vocab += [r for r in db.table("vocabulary").select("id, lesson_id, word, furigana, meaning_vi, han_viet").limit(60).execute().data if r["id"] not in {v["id"] for v in vocab}]
    return {"vocab": vocab, "kanji": kanji, "grammar": grammar}


def _vocab_items(vocab: list[dict], weak_ids: set) -> list[dict]:
    out = []
    focus = sorted(vocab, key=lambda v: v["id"] not in weak_ids)
    for v in focus:
        others = _pick(vocab, 6, v)
        kind = random.choice(["meaning", "word", "reading"] if v["furigana"] and v["furigana"] != v["word"] else ["meaning", "word"])
        if kind == "meaning":
            prompt, answer, opts = f"「{v['word']}」 nghĩa là gì?", v["meaning_vi"], [o["meaning_vi"] for o in others]
        elif kind == "word":
            prompt, answer, opts = f"Từ nào nghĩa là “{v['meaning_vi']}”?", v["word"], [o["word"] for o in others]
        else:
            prompt, answer, opts = f"「{v['word']}」 đọc là gì?", v["furigana"], [o["furigana"] for o in others if o["furigana"] != o["word"]]
        options = _options(answer, opts)
        if len(options) < 3:
            continue
        reading = f" ({v['furigana']})" if v["furigana"] and v["furigana"] != v["word"] else ""
        hv = f", Hán Việt {v['han_viet']}" if v.get("han_viet") else ""
        out.append({
            "type": f"vocab_{kind}", "item_type": "vocabulary", "item_id": v["id"], "prompt": prompt, "options": options, "answer": answer,
            "explain": f"{v['word']}{reading}: {v['meaning_vi']}{hv}.", "weak": v["id"] in weak_ids, "ai_generated": False,
        })
    return out


def _kanji_items(kanji: list[dict], weak_ids: set) -> list[dict]:
    out = []
    for k in sorted(kanji, key=lambda x: x["id"] not in weak_ids):
        label = lambda x: f"{(x.get('han_viet') or '').upper()} · {x['meaning_vi']}".strip(" ·")  # noqa: E731
        options = _options(label(k), [label(o) for o in _pick(kanji, 5, k)])
        if len(options) < 3:
            continue
        out.append({
            "type": "kanji_meaning", "item_type": "kanji", "item_id": k["id"], "prompt": f"Chữ 「{k['character']}」 có âm Hán Việt và nghĩa là gì?",
            "options": options, "answer": label(k), "explain": f"{k['character']}: {label(k)}.", "weak": k["id"] in weak_ids, "ai_generated": False,
        })
    return out


def _core(pattern: str) -> str | None:
    parts = [p for p in re.split(r"[〜～~…・/／\s、,（）()]+", pattern) if p]
    return max(parts, key=len) if parts else None


def _grammar_items(grammar: list[dict], weak_ids: set) -> list[dict]:
    out = []
    cores = {g["id"]: _core(g["pattern"]) for g in grammar}
    for g in sorted(grammar, key=lambda x: x["id"] not in weak_ids):
        core = cores[g["id"]]
        ex = next((e for e in (g.get("examples") or []) if core and core in (e.get("ja") or "")), None)
        if not ex or len(core) < 1:
            continue
        others = [c for gid, c in cores.items() if gid != g["id"] and c and c != core]
        options = _options(core, random.sample(others, min(3, len(others))))
        if len(options) < 2:
            continue
        out.append({
            "type": "grammar_cloze", "item_type": "grammar", "item_id": g["id"], "prompt": ex["ja"].replace(core, "（　）", 1), "prompt_vi": ex.get("vi", ""),
            "options": options, "answer": core, "explain": f"{g['pattern']}: {g['meaning_vi']}.", "weak": g["id"] in weak_ids, "ai_generated": False,
        })
    return out


def _ai_items(db, user_id: str, vocab: list[dict], weak_ids: set, n: int) -> list[dict]:
    words = [v for v in vocab if v["id"] in weak_ids][:n] or vocab[:n]
    if not words:
        return []
    by_word = {v["word"]: v for v in words}
    prompt = "Từ cần luyện:\n" + "\n".join(f"- {v['word']} ({v['furigana']}): {v['meaning_vi']}" for v in words) + f"\nViết {len(words)} câu, mỗi từ một câu."

    def ok(d):
        return isinstance(d, dict) and isinstance(d.get("items"), list)

    try:
        data = common.ask_json(db, user_id, "practice", "practice", AI_SYSTEM, prompt, max_tokens=1200, check=ok)
    except HTTPException:  # hết lượt AI hôm nay
        return []
    out = []
    for it in (data or {}).get("items", [])[:n]:
        opts = [str(o) for o in (it.get("options") or [])]
        ans, sent = str(it.get("answer") or ""), str(it.get("sentence") or "")
        v = by_word.get(str(it.get("word") or "")) or by_word.get(ans)
        if not v or ans not in opts or len(set(opts)) != 4 or sent.count("（　）") != 1:
            continue
        random.shuffle(opts)
        out.append({
            "type": "ai_cloze", "item_type": "vocabulary", "item_id": v["id"], "prompt": sent, "prompt_vi": str(it.get("vi") or ""),
            "options": opts, "answer": ans, "explain": str(it.get("explain") or ""), "weak": v["id"] in weak_ids, "ai_generated": True,
        })
    return out


def build(user: CurrentUser, size: int = 10) -> dict:
    size = max(4, min(MAX_SIZE, size))
    db = get_admin_client()
    weak = _weak(db, user.id)
    data = _load(db, weak)
    weak_ids = {i for ids in weak["ids"].values() for i in ids}
    started = common.now_ms()
    ai = _ai_items(db, user.id, data["vocab"], weak_ids, min(4, size // 3)) if common.ai_on(db, "practice") else []
    if not ai and common.ai_on(db, "practice"):
        common.log(db, user.id, "practice", "fallback", started)
    pools = [_vocab_items(data["vocab"], weak_ids), _kanji_items(data["kanji"], weak_ids), _grammar_items(data["grammar"], weak_ids)]
    items, used = list(ai), {(i["item_type"], i["item_id"]) for i in ai}
    # trộn đều các loại, mục yếu trước
    while len(items) < size and any(pools):
        for pool in pools:
            while pool:
                it = pool.pop(0)
                if (it["item_type"], it["item_id"]) not in used:
                    items.append(it)
                    used.add((it["item_type"], it["item_id"]))
                    break
            if len(items) >= size:
                break
    if not items:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Chưa có nội dung để luyện. Hãy học bài đầu tiên trong lộ trình trước nhé.")
    for n, it in enumerate(items):
        it["id"] = f"p{n}"
    return {
        "items": items,
        "sources": {"weak_cards": len(weak_ids), "mistakes": weak["mistakes"], "lessons": len(weak["lessons"])},
        "ai_used": bool(ai),
    }


def record(user: CurrentUser, results: list[dict]) -> dict:
    """Câu sai đưa lại vào lịch ôn ngay hôm nay; cộng số câu đã làm vào hoạt động học trong ngày."""
    db = get_admin_client()
    wrong = [r for r in results if not r.get("correct") and r.get("item_type") in ("vocabulary", "kanji", "grammar")]
    now = datetime.now(timezone.utc).isoformat()
    requeued = 0
    for r in wrong[:MAX_SIZE]:
        have = db.table("srs_items").select("id").eq("user_id", user.id).eq("item_type", r["item_type"]).eq("item_id", r["item_id"]).execute().data
        if have:
            db.table("srs_items").update({"due_at": now}).eq("id", have[0]["id"]).execute()
        else:
            db.table("srs_items").insert({"user_id": user.id, "item_type": r["item_type"], "item_id": r["item_id"], "due_at": now, "reps": 0, "lapses": 0}).execute()
        requeued += 1
    activity.record(user.id, reviews=len(results))
    correct = sum(1 for r in results if r.get("correct"))
    return {"correct": correct, "total": len(results), "requeued": requeued}
