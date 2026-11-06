"""Trợ lý soạn bài cho biên tập viên (UC24 AI Content Assistant).

- UC24.1 Sinh câu hỏi trắc nghiệm từ bài đọc: AI soạn câu hỏi đủ 4 phương án, giải thích từng phương án (BR12).
  AI tắt: sinh câu hỏi cách đọc cho các từ của khoá học xuất hiện trong bài đọc.
- UC24.2 Gợi ý câu ví dụ theo cấp độ: AI viết câu mới; AI tắt: tìm câu ví dụ có sẵn trong khoá học chứa từ / mẫu đó.
- UC24.3 Rà soát chính tả và ngữ pháp tiếng Nhật: AI chỉ ra lỗi và gợi ý sửa; luôn chạy thêm bộ kiểm tra theo quy tắc
  (dấu câu nửa / toàn độ rộng, ngoặc 「」 lệch, ー sau hiragana, khoảng trắng giữa chữ Nhật...).
Mọi thứ AI soạn chỉ là bản nháp: câu hỏi lưu vào ngân hàng ở trạng thái nháp, gắn cờ ai_generated, phải qua kiểm duyệt.
"""
import random
import re

from fastapi import HTTPException, status

from app.core.security import CurrentUser
from app.core.supabase import get_admin_client
from app.modules.ai import common

JP = r"\u3040-\u30ff\u4e00-\u9fff"
KEYS = ["A", "B", "C", "D"]

QUESTIONS_SYSTEM = (
    "Bạn là người ra đề JLPT cho người Việt. Từ bài đọc, soạn câu hỏi trắc nghiệm đọc hiểu / từ vựng đúng trình độ. "
    "Mỗi câu đúng 4 phương án, chỉ 1 đáp án đúng, giải thích từng phương án bằng tiếng Việt. "
    "Chỉ trả về JSON: {\"items\": [{\"question_text\": \"<câu hỏi tiếng Nhật>\", \"skill\": \"reading|vocabulary|grammar|kanji\", "
    "\"options\": [{\"key\": \"A\", \"text\": \"...\", \"explain\": \"<vì sao đúng / sai>\"}], \"correct_key\": \"A|B|C|D\", "
    "\"explanation\": \"<giải thích tổng>\", \"difficulty\": <0..1>}]}"
)
EXAMPLES_SYSTEM = (
    "Bạn là giáo viên tiếng Nhật cho người Việt. Viết câu ví dụ tự nhiên, đúng trình độ JLPT được cho, dùng từ / mẫu được cho, "
    "chỉ dùng từ vựng và Kanji phù hợp trình độ. Chỉ trả về JSON: {\"items\": [{\"ja\": \"...\", \"kana\": \"<cách đọc hiragana cả câu>\", \"vi\": \"...\"}]}"
)
PROOFREAD_SYSTEM = (
    "Bạn là biên tập viên tiếng Nhật. Rà soát văn bản: chính tả, Kanji sai, trợ từ, chia động từ, kính ngữ, dấu câu. "
    "Chỉ báo lỗi thật, không sửa văn phong khi đã đúng. Chỉ trả về JSON: {\"issues\": [{\"excerpt\": \"<đoạn có lỗi, trích nguyên văn>\", "
    "\"issue\": \"<lỗi gì, tiếng Việt>\", \"suggestion\": \"<cách sửa>\", \"severity\": \"error|warning\"}], \"corrected\": \"<toàn văn đã sửa>\"}"
)


def _level_ok(level: str) -> str:
    if level not in ("N5", "N4", "N3", "N2", "N1"):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Cấp độ phải từ N5 đến N1")
    return level


# ---------------------------------------------------------------- UC24.1
def _valid_question(q) -> bool:
    try:
        opts = q["options"]
        return (
            isinstance(q.get("question_text"), str) and q["question_text"].strip()
            and len(opts) == 4 and [o["key"] for o in opts] == KEYS
            and all(str(o.get("text", "")).strip() and str(o.get("explain", "")).strip() for o in opts)
            and len({o["text"] for o in opts}) == 4
            and q.get("correct_key") in KEYS and str(q.get("explanation", "")).strip()
        )
    except (KeyError, TypeError):
        return False


def _fallback_questions(db, passage: str, level: str, count: int) -> list[dict]:
    rows = db.table("vocabulary").select("word, furigana, meaning_vi").execute().data
    found = [r for r in rows if r["word"] != r["furigana"] and r["word"] in passage and re.search(f"[{JP}]", r["word"])]
    found = list({r["word"]: r for r in found}.values())
    readings = [r["furigana"] for r in rows if r["word"] != r["furigana"]]
    out = []
    for r in sorted(found, key=lambda x: -len(x["word"]))[:count]:
        wrong = [x for x in random.sample(readings, min(12, len(readings))) if x != r["furigana"]][:3]
        if len(wrong) < 3:
            continue
        texts = wrong + [r["furigana"]]
        random.shuffle(texts)
        correct = KEYS[texts.index(r["furigana"])]
        out.append({
            "question_text": f"文中の「{r['word']}」の読み方はどれですか。",
            "skill": "vocabulary",
            "options": [{"key": k, "text": t, "explain": f"Đúng: {r['word']} đọc là {r['furigana']} ({r['meaning_vi']})." if t == r["furigana"] else f"Sai: {r['word']} không đọc là {t}."} for k, t in zip(KEYS, texts)],
            "correct_key": correct,
            "explanation": f"{r['word']} ({r['furigana']}): {r['meaning_vi']}.",
            "difficulty": 0.3,
            "ai_generated": False,
        })
    return out


def gen_questions(user: CurrentUser, passage: str, level: str, count: int) -> dict:
    passage, level = passage.strip(), _level_ok(level)
    if len(passage) < 20 or not re.search(f"[{JP}]", passage):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Hãy dán một bài đọc tiếng Nhật (ít nhất 20 ký tự)")
    count = max(1, min(5, count))
    db = get_admin_client()
    started = common.now_ms()
    data = common.ask_json(
        db, user.id, "content_assist", "content_questions", QUESTIONS_SYSTEM,
        f"Trình độ: {level}\nSố câu: {count}\nBài đọc:\n{passage[:3000]}", max_tokens=2500,
        check=lambda d: isinstance(d, dict) and isinstance(d.get("items"), list),
    )
    items = [{**q, "skill": q.get("skill") if q.get("skill") in ("reading", "vocabulary", "grammar", "kanji") else "reading",
              "difficulty": min(1, max(0, float(q.get("difficulty") or 0.5))), "ai_generated": True}
             for q in (data or {}).get("items", []) if _valid_question(q)][:count]
    if items:
        return {"items": items, "source": "ai", "dropped": len((data or {}).get("items", [])) - len(items)}
    common.log(db, user.id, "content_questions", "fallback", started)
    return {
        "items": _fallback_questions(db, passage, level, count),
        "source": "course",
        "note": "AI đang tắt: đã soạn câu hỏi cách đọc cho các từ của khoá học có trong bài đọc.",
    }


# ---------------------------------------------------------------- UC24.2
def gen_examples(user: CurrentUser, term: str, level: str, count: int) -> dict:
    term, level = term.strip()[:40], _level_ok(level)
    if not term:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Hãy nhập từ hoặc mẫu ngữ pháp")
    count = max(1, min(6, count))
    db = get_admin_client()
    started = common.now_ms()
    data = common.ask_json(
        db, user.id, "content_assist", "content_examples", EXAMPLES_SYSTEM,
        f"Trình độ: {level}\nTừ / mẫu: {term}\nSố câu: {count}", max_tokens=1200,
        check=lambda d: isinstance(d, dict) and isinstance(d.get("items"), list),
    )
    core = re.sub(r"[〜～~\s]", "", term)
    items = [{"ja": str(i["ja"]), "kana": str(i.get("kana") or ""), "vi": str(i.get("vi") or ""), "ai_generated": True}
             for i in (data or {}).get("items", []) if isinstance(i, dict) and i.get("ja")][:count]
    if items:
        return {"items": items, "source": "ai"}
    common.log(db, user.id, "content_examples", "fallback", started)
    found = []
    for r in db.table("vocabulary").select("word, example_ja, example_vi").execute().data:
        if r.get("example_ja") and core and core in r["example_ja"]:
            found.append({"ja": r["example_ja"], "kana": "", "vi": r.get("example_vi") or "", "ai_generated": False})
    for g in db.table("grammar_points").select("pattern, examples").execute().data:
        for e in g.get("examples") or []:
            if core and core in (e.get("ja") or ""):
                found.append({"ja": e["ja"], "kana": "", "vi": e.get("vi", ""), "ai_generated": False})
    uniq = list({f["ja"]: f for f in found}.values())[:count]
    return {"items": uniq, "source": "course", "note": "AI đang tắt: đây là các câu ví dụ có sẵn trong khoá học chứa từ / mẫu này."}


# ---------------------------------------------------------------- UC24.3
RULES = [
    (r"[ｦ-ﾟ]+", "Katakana nửa độ rộng", "Dùng katakana toàn độ rộng (ｶﾀｶﾅ → カタカナ)", "error"),
    (rf"(?<=[{JP}])[,]", "Dấu phẩy kiểu Latin trong câu tiếng Nhật", "Dùng 、", "warning"),
    (rf"(?<=[{JP}])\.(?!\d)", "Dấu chấm kiểu Latin trong câu tiếng Nhật", "Dùng 。", "warning"),
    (rf"(?<=[{JP}])[!?](?=\s|$|[{JP}])", "Dấu ! ? nửa độ rộng sau chữ Nhật", "Dùng ！ hoặc ？", "warning"),
    (rf"(?<=[{JP}])[ 　]+(?=[{JP}])", "Khoảng trắng giữa chữ Nhật", "Tiếng Nhật không cách chữ (trừ sách cho người mới học có chủ đích)", "warning"),
    (r"(?<=[\u3041-\u3096])ー", "Dấu kéo dài ー sau hiragana", "Trong văn chuẩn, trường âm hiragana viết bằng chữ: おかあさん, không viết おかーさん", "warning"),
    (r"。。|、、|をを|がが", "Lặp dấu câu / trợ từ", "Xoá phần lặp", "error"),
    (r"っ(?=[。、！？\s]|$)", "っ đứng cuối câu", "Kiểm tra lại: っ nhỏ thường đứng trước phụ âm", "warning"),
]


def _rule_issues(text: str) -> list[dict]:
    out = []
    for pat, issue, sug, sev in RULES:
        for m in re.finditer(pat, text):
            a, b = max(0, m.start() - 6), min(len(text), m.end() + 6)
            out.append({"excerpt": text[a:b], "issue": issue, "suggestion": sug, "severity": sev, "source": "rule"})
    opens, closes = text.count("「"), text.count("」")
    if opens != closes:
        out.append({"excerpt": "「 」", "issue": f"Ngoặc 「」 lệch: {opens} mở, {closes} đóng", "suggestion": "Thêm hoặc bỏ ngoặc cho đủ cặp", "severity": "error", "source": "rule"})
    return out[:30]


def proofread(user: CurrentUser, text: str) -> dict:
    text = text.strip()
    if not re.search(f"[{JP}]", text):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Hãy dán đoạn văn tiếng Nhật cần rà soát")
    db = get_admin_client()
    started = common.now_ms()
    rules = _rule_issues(text[:5000])
    data = common.ask_json(
        db, user.id, "content_assist", "content_proofread", PROOFREAD_SYSTEM, text[:3000], max_tokens=2000,
        check=lambda d: isinstance(d, dict) and isinstance(d.get("issues"), list),
    )
    if data:
        ai = [{**{k: str(i.get(k) or "") for k in ("excerpt", "issue", "suggestion")},
               "severity": i.get("severity") if i.get("severity") in ("error", "warning") else "warning", "source": "ai"}
              for i in data["issues"] if isinstance(i, dict) and i.get("issue")][:30]
        return {"issues": ai + rules, "corrected": str(data.get("corrected") or ""), "source": "ai"}
    common.log(db, user.id, "content_proofread", "fallback", started)
    return {"issues": rules, "corrected": "", "source": "rule",
            "note": "AI đang tắt: chỉ kiểm tra theo quy tắc (dấu câu, độ rộng chữ, ngoặc). Chính tả và ngữ pháp cần AI hoặc người duyệt."}
