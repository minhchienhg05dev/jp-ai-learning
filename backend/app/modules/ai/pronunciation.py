"""Luyện phát âm (UC18, FR-27, BR17, BR18).

Trình duyệt nhận giọng nói (Web Speech API, ja-JP) thành chữ, rồi gửi chữ (không gửi âm thanh) lên đây.
Máy chủ quy chữ về hiragana bằng chính câu mẫu và bảng từ vựng của khoá học, chia theo mora (âm tiết tiếng Nhật),
so khớp với câu mẫu và chỉ ra mora đúng, sai, thiếu, thừa; nhắc riêng các lỗi hay gặp của người Việt:
trường âm, âm ngắt っ, âm ん, âm đục. Cao độ (pitch accent) của từ mẫu theo giọng Tokyo được trả về để vẽ
đồ thị; đồ thị cao độ giọng người học do trình duyệt tự đo, không gửi lên máy chủ (BR18).
"""
import time
import unicodedata

from fastapi import HTTPException, status

from app.core.supabase import get_admin_client
from app.modules.ai import config as ai_config
from app.modules.ai.kaiwa import _log, _now_ms, _today_count

SMALL = set("ゃゅょぁぃぅぇぉゎャュョァィゥェォヮ")


def W(id_, ja, kana, vi, accent=None):
    return {"id": id_, "ja": ja, "kana": kana, "vi": vi, "accent": accent}


# Cao độ theo giọng Tokyo (số = vị trí mora hạ giọng; 0 = không hạ). Chỉ ghi những từ phổ biến, chắc chắn.
GROUPS = [
    {
        "key": "cap-cao-do",
        "title": "Cặp từ khác cao độ",
        "note": "Cùng cách đọc, khác cao độ là khác nghĩa.",
        "items": [
            W("ame-1", "雨", "あめ", "mưa", 1),
            W("ame-0", "飴", "あめ", "kẹo", 0),
            W("hashi-1", "箸", "はし", "đũa", 1),
            W("hashi-2", "橋", "はし", "cây cầu", 2),
            W("hana-2", "花", "はな", "hoa", 2),
            W("hana-0", "鼻", "はな", "mũi", 0),
        ],
    },
    {
        "key": "tu-n5",
        "title": "Từ vựng N5",
        "note": "Chú ý trường âm, âm ngắt っ và âm ん.",
        "items": [
            W("sensei", "先生", "せんせい", "giáo viên", 3),
            W("gakusei", "学生", "がくせい", "học sinh", 0),
            W("gakkou", "学校", "がっこう", "trường học", 0),
            W("densha", "電車", "でんしゃ", "tàu điện", 0),
            W("denwa", "電話", "でんわ", "điện thoại", 0),
            W("tomodachi", "友達", "ともだち", "bạn bè", 0),
            W("nihon", "日本", "にほん", "Nhật Bản", 2),
            W("gohan", "ご飯", "ごはん", "cơm", 1),
            W("kohii", "コーヒー", "コーヒー", "cà phê", 3),
            W("kitte", "切手", "きって", "con tem", 0),
            W("inu", "犬", "いぬ", "con chó", 2),
            W("neko", "猫", "ねこ", "con mèo", 1),
        ],
    },
    {
        "key": "chao-hoi",
        "title": "Câu chào hỏi",
        "note": "Nói liền, không ngắt từng chữ.",
        "items": [
            W("ohayou", "おはようございます", "おはようございます", "chào buổi sáng"),
            W("konnichiwa", "こんにちは", "こんにちは", "xin chào"),
            W("arigatou", "ありがとうございます", "ありがとうございます", "cảm ơn"),
            W("sumimasen", "すみません", "すみません", "xin lỗi, làm ơn", 4),
            W("hajimemashite", "はじめまして", "はじめまして", "rất vui được gặp"),
            W("yoroshiku", "よろしくお願いします", "よろしくおねがいします", "mong được giúp đỡ"),
        ],
    },
    {
        "key": "cau-n5",
        "title": "Câu N5",
        "note": "Câu trong các bài học, đọc đủ trợ từ.",
        "items": [
            W("c1", "私は学生です。", "わたしはがくせいです", "Tôi là sinh viên."),
            W("c2", "駅はどこですか。", "えきはどこですか", "Nhà ga ở đâu?"),
            W("c3", "毎朝六時に起きます。", "まいあさろくじにおきます", "Sáng nào tôi cũng dậy lúc 6 giờ."),
            W("c4", "コーヒーを一つください。", "コーヒーをひとつください", "Cho tôi một ly cà phê."),
            W("c5", "日本語が少しわかります。", "にほんごがすこしわかります", "Tôi hiểu một chút tiếng Nhật."),
            W("c6", "きのうは雨でした。", "きのうはあめでした", "Hôm qua trời mưa."),
            W("c7", "ちょっと待ってください。", "ちょっとまってください", "Xin đợi một chút."),
            W("c8", "富士山に登ったことがあります。", "ふじさんにのぼったことがあります", "Tôi đã từng leo núi Phú Sĩ."),
        ],
    },
]
ITEMS = {it["id"]: it for g in GROUPS for it in g["items"]}


def to_hira(s: str) -> str:
    out = []
    for ch in unicodedata.normalize("NFKC", s):
        o = ord(ch)
        out.append(chr(o - 0x60) if 0x30A1 <= o <= 0x30F6 else ch)
    return "".join(c for c in out if c == "ー" or "぀" <= c <= "ゟ" or "一" <= c <= "鿿")


def morae(kana: str) -> list[str]:
    out: list[str] = []
    for ch in kana:
        if ch in SMALL and out:
            out[-1] += ch
        else:
            out.append(ch)
    return out


def pitch_pattern(n_morae: int, accent: int | None) -> list[str] | None:
    """Mẫu cao thấp từng mora theo giọng Tokyo."""
    if accent is None:
        return None
    if accent == 1:
        return ["H"] + ["L"] * (n_morae - 1)
    pat = ["L"] + ["H"] * (n_morae - 1)
    if accent >= 2:
        pat = ["L"] + ["H"] * (accent - 1) + ["L"] * (n_morae - accent)
    return pat


def items() -> dict:
    db = get_admin_client()
    return {
        "enabled": ai_config.enabled(db, "pronunciation"),
        "daily_limit": ai_config.daily_limit(db, "pronunciation"),
        "groups": [
            {
                **{k: g[k] for k in ("key", "title", "note")},
                "items": [{**it, "morae": morae(to_hira(it["kana"])), "pitch": pitch_pattern(len(morae(to_hira(it["kana"]))), it["accent"])} for it in g["items"]],
            }
            for g in GROUPS
        ],
    }


_vocab_cache: dict = {"at": 0.0, "pairs": []}


def _vocab_pairs() -> list[tuple[str, str]]:
    """(chữ, cách đọc) từ bảng từ vựng khoá học và danh sách luyện phát âm, dài trước ngắn sau; nhớ 10 phút."""
    if time.monotonic() - _vocab_cache["at"] > 600 or not _vocab_cache["pairs"]:
        rows = get_admin_client().table("vocabulary").select("word, furigana").execute().data
        pairs = {(r["word"], r["furigana"]) for r in rows if r.get("word") and r.get("furigana") and r["word"] != r["furigana"]}
        pairs |= {(it["ja"].rstrip("。"), it["kana"]) for it in ITEMS.values()}
        _vocab_cache.update(at=time.monotonic(), pairs=sorted(pairs, key=lambda p: -len(p[0])))
    return _vocab_cache["pairs"]


def reading_of(text: str, target: dict) -> str:
    t = unicodedata.normalize("NFKC", text).replace(" ", "")
    t = t.replace(target["ja"].rstrip("。"), target["kana"])
    for word, kana in _vocab_pairs():
        if word in t:
            t = t.replace(word, kana.split("/")[0].strip())
    return to_hira(t)


def _align(a: list[str], b: list[str]) -> list[dict]:
    """Căn hai dãy mora (mẫu a, người học b) bằng khoảng cách sửa; trả trạng thái từng mora của mẫu."""
    n, m = len(a), len(b)
    d = [[0] * (m + 1) for _ in range(n + 1)]
    for i in range(n + 1):
        d[i][0] = i
    for j in range(m + 1):
        d[0][j] = j
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            d[i][j] = min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] != b[j - 1]))
    i, j, out = n, m, []
    while i > 0 or j > 0:
        if i > 0 and j > 0 and d[i][j] == d[i - 1][j - 1] + (a[i - 1] != b[j - 1]):
            out.append({"mora": a[i - 1], "heard": b[j - 1], "status": "ok" if a[i - 1] == b[j - 1] else "wrong"})
            i, j = i - 1, j - 1
        elif i > 0 and d[i][j] == d[i - 1][j] + 1:
            out.append({"mora": a[i - 1], "heard": None, "status": "missing"})
            i -= 1
        else:
            out.append({"mora": None, "heard": b[j - 1], "status": "extra"})
            j -= 1
    return out[::-1]


VOICED = str.maketrans("がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽ", "かきくけこさしすせそたちつてとはひふへほはひふへほ")


def _tips(aligned: list[dict]) -> list[str]:
    tips = []
    for x in aligned:
        m, h = x["mora"], x["heard"]
        if x["status"] == "missing" and m in ("う", "い", "ー"):
            tips.append("Kéo dài trường âm: nguyên âm dài phải giữ đủ 2 nhịp (せんせい, こうこう, コーヒー).")
        elif x["status"] == "missing" and m == "っ":
            tips.append("Âm ngắt っ: dừng một nhịp trước phụ âm sau (きって, がっこう).")
        elif x["status"] == "missing" and m == "ん":
            tips.append("Âm ん là một nhịp riêng, đừng nuốt mất (でんわ, にほん).")
        elif x["status"] == "wrong" and m and h and m.translate(VOICED) == h.translate(VOICED):
            tips.append(f"Phân biệt âm đục và âm trong: mẫu là 「{m}」, máy nghe thành 「{h}」.")
    return list(dict.fromkeys(tips))[:3]


def score(user_id: str, item_id: str, alternatives: list[str]) -> dict:
    target = ITEMS.get(item_id)
    if not target:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Không có câu luyện này")
    db = get_admin_client()
    if not ai_config.enabled(db, "pronunciation"):
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Chấm phát âm đang tạm tắt để bảo trì. Bạn vẫn nghe mẫu và luyện nói theo được.")
    limit = ai_config.daily_limit(db, "pronunciation")  # BR17, mặc định 50 lượt mỗi ngày
    if _today_count(db, user_id, "pronunciation") >= limit:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, f"Bạn đã chấm {limit} lượt hôm nay. Mai luyện tiếp nhé!")
    started = _now_ms()
    want = morae(to_hira(target["kana"]))
    best = None
    for alt in [a for a in alternatives if a and a.strip()][:5]:
        heard = reading_of(alt, target)
        aligned = _align(want, morae(heard))
        ok = sum(1 for x in aligned if x["status"] == "ok")
        sc = round(100 * ok / max(len(want), len([x for x in aligned if x["status"] != "missing"])))
        if not best or sc > best["score"]:
            best = {"score": sc, "heard_text": alt, "heard_kana": heard, "morae": aligned}
    if not best:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Máy chưa nghe được gì, hãy nói to và rõ hơn")
    _log(db, user_id, "pronunciation", "ok", started)
    best["tips"] = _tips(best["morae"]) or (["Rất tốt! Thử đọc nhanh hơn một chút, giữ nhịp đều từng mora."] if best["score"] >= 90 else [])
    best["level"] = "Rất tốt" if best["score"] >= 90 else "Khá" if best["score"] >= 70 else "Cần luyện thêm"
    return best
