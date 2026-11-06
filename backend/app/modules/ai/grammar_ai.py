"""AI ngữ pháp nâng cao (UC19.1 phân tích câu phức, UC19.2 so sánh mẫu ngữ pháp dễ nhầm).

UC19.1: AI tách câu thành cụm, ghi vai trò từng cụm, cách đọc, các mẫu ngữ pháp có trong câu và bản dịch.
  AI tắt: tách cụm theo từ vựng khoá học + trợ từ + đuôi câu, dò các mẫu ngữ pháp của khoá học có trong câu.
UC19.2: các cặp hay nhầm đã soạn sẵn là nguồn chính thống; cặp chưa có thì hỏi AI, AI tắt thì đặt cạnh nhau
  thông tin hai mẫu lấy từ bảng ngữ pháp của khoá học.
"""
import re
import time

from fastapi import HTTPException, status

from app.core.supabase import get_admin_client
from app.modules.ai import common
from app.modules.ai.grammar_data import ENDINGS, PAIR_BY_KEY, PAIRS, PARTICLES, ROLE_BEFORE

JP_RE = re.compile(r"[぀-ヿ一-鿿]")
MAX_LEN = 200

ANALYZE_SYSTEM = (
    "Bạn là giáo viên tiếng Nhật cho người Việt. Phân tích câu tiếng Nhật người học gửi. "
    "Chỉ trả về JSON: {\"translation\": \"<dịch tự nhiên sang tiếng Việt>\", "
    "\"chunks\": [{\"text\": \"<cụm, ghép lại đúng câu gốc>\", \"reading\": \"<hiragana nếu có Kanji, không thì để trống>\", "
    "\"role\": \"<vai trò ngắn: Chủ đề, Chủ ngữ, Tân ngữ, Vị ngữ, Trợ từ, Bổ nghĩa, Mệnh đề phụ...>\", \"note\": \"<nghĩa hoặc giải thích ngắn>\"}], "
    "\"grammar\": [{\"pattern\": \"<mẫu, ví dụ 〜たことがある>\", \"meaning\": \"<nghĩa>\", \"explain\": \"<vai trò của mẫu trong câu này>\"}], "
    "\"structure\": \"<1-2 câu tóm tắt cấu trúc câu: mệnh đề chính, mệnh đề phụ>\"}. Giải thích bằng tiếng Việt, ngắn gọn."
)

COMPARE_SYSTEM = (
    "Bạn là giáo viên tiếng Nhật cho người Việt. So sánh hai mẫu ngữ pháp người học hay nhầm. "
    "Chỉ trả về JSON: {\"summary\": \"<1-2 câu điểm khác nhau cốt lõi>\", "
    "\"rows\": [{\"aspect\": \"<khía cạnh>\", \"a\": \"<mẫu A>\", \"b\": \"<mẫu B>\"}] (3-5 dòng), "
    "\"examples\": {\"a\": [{\"ja\": \"...\", \"vi\": \"...\"}], \"b\": [{\"ja\": \"...\", \"vi\": \"...\"}]} (mỗi bên 2 câu, trình độ phù hợp), "
    "\"tip\": \"<mẹo nhớ 1 câu>\", "
    "\"quiz\": [{\"question\": \"<câu có chỗ trống （　）>\", \"options\": [\"<A>\", \"<B>\"], \"answer\": \"<đáp án>\", \"explain\": \"<vì sao>\"}] (2 câu, mỗi câu chỉ một đáp án đúng)}"
)


def _vocab(db) -> list[tuple[str, str, str]]:
    """(chữ, cách đọc, nghĩa) của từ vựng khoá học, dài trước ngắn sau; nhớ 10 phút."""
    now = time.monotonic()
    if _cache["rows"] is not None and now - _cache["at"] < 600:
        return _cache["rows"]
    try:
        rows = db.table("vocabulary").select("word, furigana, meaning_vi").execute().data
    except Exception:
        rows = []
    out = {}
    for r in rows:
        for form in {r["word"], (r.get("furigana") or "").split("/")[0].strip()}:
            if form and len(form) >= 1 and form not in PARTICLES:
                out.setdefault(form, (form, r.get("furigana") or "", r.get("meaning_vi") or ""))
    _cache.update(at=now, rows=sorted(out.values(), key=lambda t: -len(t[0])))
    return _cache["rows"]


_cache: dict = {"at": 0.0, "rows": None}


def _pattern_parts(pattern: str) -> list[str]:
    core = re.sub(r"[（(][^)）]*[)）]", "", pattern)
    core = re.sub(r"[A-Za-z0-9\-]+", " ", core)  # bỏ ký hiệu chỗ trống: N1, V-て, Adj, S...
    return [p for p in re.split(r"[〜～~…・/／\s、,]+", core) if p]


def _match_grammar(db, sentence: str) -> list[dict]:
    try:
        rows = db.table("grammar_points").select("pattern, meaning_vi, usage").execute().data
    except Exception:
        rows = []
    found, seen = [], set()
    for r in rows:
        parts = _pattern_parts(r["pattern"])
        if not parts or max(len(p) for p in parts) < 2 or r["pattern"] in seen:
            continue
        pos, ok = 0, True
        for p in parts:
            i = sentence.find(p, pos)
            if i < 0:
                ok = False
                break
            pos = i + len(p)
        if ok:
            seen.add(r["pattern"])
            found.append({"pattern": r["pattern"], "meaning": r["meaning_vi"], "explain": r.get("usage") or ""})
    return found[:6]


def _segment(db, sentence: str) -> list[dict]:
    """Tách câu: ưu tiên từ vựng khoá học (dài nhất), rồi đuôi câu, rồi trợ từ; phần còn lại gom thành một cụm."""
    vocab = _vocab(db)
    endings = sorted(ENDINGS, key=len, reverse=True)
    particles = sorted(PARTICLES, key=len, reverse=True)
    chunks, buf, i = [], "", 0
    s = sentence.strip()

    def flush():
        nonlocal buf
        if buf:
            chunks.append({"text": buf, "reading": "", "role": "", "note": "", "kind": "other"})
            buf = ""

    while i < len(s):
        ch = s[i]
        if ch in "。、！？!?「」『』 　":
            flush()
            chunks.append({"text": ch, "reading": "", "role": "Dấu câu", "note": "", "kind": "punct"})
            i += 1
            continue
        hit = next((v for v in vocab if s.startswith(v[0], i)), None)
        # cụm Kanji liền nhau (日本, 勉強...) mà từ điển khoá học chỉ có từng chữ: giữ nguyên cả cụm
        run = re.match(r"[\u4e00-\u9fff々]+", s[i:])
        if run and len(run.group(0)) > 1 and (not hit or len(hit[0]) < len(run.group(0))):
            flush()
            word = run.group(0)
            known = next((v for v in vocab if v[0] == word), None)
            chunks.append({"text": word, "reading": known[1] if known else "", "role": "", "note": known[2] if known else "", "kind": "word"})
            i += len(word)
            continue
        if hit and (len(hit[0]) >= 2 or not re.match(r"[\u3040-\u309f]", hit[0])):
            flush()
            reading = hit[1] if hit[1] != hit[0] else ""
            chunks.append({"text": hit[0], "reading": reading, "role": "", "note": hit[2], "kind": "word"})
            i += len(hit[0])
            continue
        end = next((e for e in endings if s.startswith(e, i)), None)
        if end and (chunks or buf):
            flush()
            chunks.append({"text": end, "reading": "", "role": "Vị ngữ", "note": ENDINGS[end], "kind": "ending"})
            i += len(end)
            continue
        par = next((p for p in particles if s.startswith(p, i)), None)
        if par and (chunks or buf):
            flush()
            chunks.append({"text": par, "reading": "", "role": "Trợ từ", "note": PARTICLES[par], "kind": "particle"})
            i += len(par)
            continue
        buf += ch
        i += 1
    flush()
    # vai trò của cụm đứng trước trợ từ
    for k, c in enumerate(chunks):
        if c["kind"] == "particle" and k > 0 and chunks[k - 1]["kind"] in ("word", "other") and not chunks[k - 1]["role"]:
            chunks[k - 1]["role"] = ROLE_BEFORE.get(c["text"], "Bổ nghĩa")
        if c["kind"] == "ending" and k > 0 and chunks[k - 1]["kind"] in ("word", "other") and not chunks[k - 1]["role"]:
            chunks[k - 1]["role"] = "Vị ngữ"
    for c in chunks:
        c["role"] = c["role"] or "Thành phần"
        c.pop("kind")
    return chunks


def analyze(user_id: str, sentence: str) -> dict:
    sentence = (sentence or "").strip()
    if not JP_RE.search(sentence):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Hãy nhập một câu tiếng Nhật")
    if len(sentence) > MAX_LEN:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, f"Câu dài tối đa {MAX_LEN} ký tự")
    db = get_admin_client()
    started = common.now_ms()
    data = common.ask_json(
        db, user_id, "grammar", "grammar_analyze", ANALYZE_SYSTEM, f"Câu: {sentence}", max_tokens=1200,
        check=lambda d: isinstance(d, dict) and isinstance(d.get("chunks"), list) and len(d["chunks"]) > 0
        and all(isinstance(c, dict) and c.get("text") for c in d["chunks"]),
    )
    if data:
        return {
            "sentence": sentence,
            "translation": str(data.get("translation") or ""),
            "chunks": [{k: str(c.get(k) or "") for k in ("text", "reading", "role", "note")} for c in data["chunks"]][:40],
            "grammar": [{k: str(g.get(k) or "") for k in ("pattern", "meaning", "explain")} for g in (data.get("grammar") or []) if isinstance(g, dict)][:8],
            "structure": str(data.get("structure") or ""),
            "source": "ai",
            "ai_generated": True,
        }
    common.log(db, user_id, "grammar_analyze", "fallback", started)
    return {
        "sentence": sentence,
        "translation": "",
        "chunks": _segment(db, sentence),
        "grammar": _match_grammar(db, sentence),
        "structure": "",
        "source": "course",
        "ai_generated": False,
        "note": "Tách cụm tự động theo từ vựng và trợ từ của khoá học, chưa có bản dịch. Bật AI để có phân tích đầy đủ.",
    }


def pairs() -> dict:
    return {"pairs": [{k: p[k] for k in ("key", "a", "b", "level", "summary")} for p in PAIRS]}


def _find_pair(a: str, b: str) -> dict | None:
    norm = lambda x: re.sub(r"[〜～~\s]", "", x)  # noqa: E731
    for p in PAIRS:
        if {norm(p["a"]), norm(p["b"])} == {norm(a), norm(b)}:
            return p
    return None


def _course_point(db, pattern: str) -> dict | None:
    try:
        rows = db.table("grammar_points").select("pattern, meaning_vi, usage, notes, examples").execute().data
    except Exception:
        return None
    key = re.sub(r"[〜～~\s]", "", pattern)
    for r in rows:
        if re.sub(r"[〜～~\s]", "", r["pattern"]) == key:
            return r
    for r in rows:
        if key and key in re.sub(r"[〜～~\s]", "", r["pattern"]):
            return r
    return None


def compare(user_id: str, a: str, b: str, key: str | None = None, ask_ai: bool = False) -> dict:
    if key:
        pair = PAIR_BY_KEY.get(key)
        if not pair:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Không có cặp này")
        a, b = pair["a"], pair["b"]
    a, b = (a or "").strip()[:30], (b or "").strip()[:30]
    if not a or not b or a == b:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Hãy nhập hai mẫu ngữ pháp khác nhau")
    curated = _find_pair(a, b)
    if curated and not ask_ai:
        flip = curated["a"] != a and curated["b"] == a
        out = {**curated, "source": "course", "ai_generated": False}
        if flip:  # giữ đúng thứ tự người học nhập
            out = {**out, "a": curated["b"], "b": curated["a"], "rows": [{"aspect": r["aspect"], "a": r["b"], "b": r["a"]} for r in curated["rows"]],
                   "examples": {"a": curated["examples"]["b"], "b": curated["examples"]["a"]}}
        return out
    db = get_admin_client()
    started = common.now_ms()

    def ok(d):
        quiz = d.get("quiz") or []
        return (
            isinstance(d, dict) and isinstance(d.get("summary"), str) and isinstance(d.get("rows"), list) and d["rows"]
            and all(isinstance(q, dict) and q.get("answer") in (q.get("options") or []) for q in quiz)
        )

    data = common.ask_json(db, user_id, "grammar", "grammar_compare", COMPARE_SYSTEM, f"Mẫu A: {a}\nMẫu B: {b}", max_tokens=1400, check=ok)
    if data:
        ex = data.get("examples") or {}
        return {
            "key": None, "a": a, "b": b, "level": None,
            "summary": data["summary"],
            "rows": [{k: str(r.get(k) or "") for k in ("aspect", "a", "b")} for r in data["rows"] if isinstance(r, dict)][:6],
            "examples": {s: [{"ja": str(e.get("ja", "")), "vi": str(e.get("vi", ""))} for e in (ex.get(s) or []) if isinstance(e, dict)][:3] for s in ("a", "b")},
            "tip": str(data.get("tip") or ""),
            "quiz": [{"question": str(q["question"]), "options": [str(o) for o in q["options"]], "answer": str(q["answer"]), "explain": str(q.get("explain") or "")} for q in (data.get("quiz") or [])][:3],
            "source": "ai", "ai_generated": True,
        }
    if curated:  # người học bấm “hỏi AI” mà AI tắt: trả bản soạn sẵn
        return {**curated, "source": "course", "ai_generated": False}
    common.log(db, user_id, "grammar_compare", "fallback", started)
    pa, pb = _course_point(db, a), _course_point(db, b)
    if not pa and not pb:
        raise HTTPException(
            status.HTTP_404_NOT_FOUND,
            "Chưa có so sánh soạn sẵn cho hai mẫu này và AI đang tắt. Hãy chọn một cặp trong danh sách gợi ý.",
        )

    def side(p, name):
        return {
            "meaning": (p or {}).get("meaning_vi") or "Chưa có trong khoá học",
            "usage": (p or {}).get("usage") or "",
            "notes": (p or {}).get("notes") or "",
            "examples": [{"ja": e.get("ja", ""), "vi": e.get("vi", "")} for e in ((p or {}).get("examples") or [])][:2],
            "pattern": (p or {}).get("pattern") or name,
        }

    sa, sb = side(pa, a), side(pb, b)
    rows = [{"aspect": "Nghĩa", "a": sa["meaning"], "b": sb["meaning"]}]
    if sa["usage"] or sb["usage"]:
        rows.append({"aspect": "Cách dùng", "a": sa["usage"] or "-", "b": sb["usage"] or "-"})
    if sa["notes"] or sb["notes"]:
        rows.append({"aspect": "Lưu ý", "a": sa["notes"] or "-", "b": sb["notes"] or "-"})
    return {
        "key": None, "a": sa["pattern"], "b": sb["pattern"], "level": None,
        "summary": "Đặt cạnh nhau thông tin hai mẫu trong khoá học. Bật AI để có phân tích điểm khác nhau chi tiết.",
        "rows": rows, "examples": {"a": sa["examples"], "b": sb["examples"]}, "tip": "", "quiz": [],
        "source": "course", "ai_generated": False,
    }
