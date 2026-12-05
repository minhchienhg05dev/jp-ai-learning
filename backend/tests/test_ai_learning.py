"""Test các tính năng AI học tập: Kanji gợi nhớ / ảnh (UC20, UC21), ngữ pháp nâng cao (UC19.1, UC19.2),
kế hoạch cá nhân (UC16.2, UC16.3), bài tập ôn (UC22.2), trợ lý soạn bài (UC24). Cả chế độ AI lẫn dự phòng."""
import json
from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient

from app.core.security import CurrentUser, get_current_user
from app.main import app
from app.modules.admin_content import assistant
from app.modules.ai import common, grammar_ai, kanji_ai, provider
from app.modules.ai import config as ai_config
from app.modules.learning import plan
from app.modules.learning import service as learning_service
from app.modules.progress import activity
from app.modules.srs import practice
from app.modules.srs import service as srs_service
from tests.fake_supabase import FakeSupabase
from tests.test_learning_quiz_ai import _seed

LEARNER = CurrentUser(id="u1", email="hv@test.vn", role="learner")
EDITOR = CurrentUser(id="e1", email="bt@test.vn", role="editor")


@pytest.fixture
def ctx(monkeypatch):
    db = FakeSupabase()
    ids = _seed(db)
    db.tables["profiles"] = [{"id": "u1", "role": "learner", "daily_minutes": 30, "jlpt_goal": "N5", "exam_date": None, "created_at": "2026-01-01T00:00:00+00:00"}]
    for mod in (common, kanji_ai, grammar_ai, plan, learning_service, practice, srs_service, activity, assistant):
        monkeypatch.setattr(mod, "get_admin_client", lambda: db)
    monkeypatch.setattr(provider.settings, "ai_provider", "")
    ai_config.forget()
    grammar_ai._cache.update(at=0.0, rows=None)
    who = {"u": LEARNER}
    app.dependency_overrides[get_current_user] = lambda: who["u"]
    yield TestClient(app), db, ids, who
    app.dependency_overrides.clear()
    ai_config.forget()


def _ai(monkeypatch, reply):
    monkeypatch.setattr(provider.settings, "ai_provider", "anthropic")
    monkeypatch.setattr(provider.settings, "ai_api_key", "test")
    monkeypatch.setattr(provider, "ask", lambda system, prompt, **kw: reply(system, prompt, kw) if callable(reply) else reply)


# ---------------------------------------------------------------- UC21 / UC20
def test_mnemonic_template_save_and_list(ctx):
    c, *_ = ctx
    body = {"kanji": "休", "han_viet": "hưu", "meaning": "nghỉ ngơi", "parts": [{"c": "亻", "name": "người"}, {"c": "木", "name": "cây"}]}
    r = c.post("/api/ai/kanji/mnemonic", json=body).json()
    assert r["source"] == "template" and "亻 (người)" in r["story"] and "HƯU" in r["story"] and r["saved"] is None
    assert c.put("/api/ai/kanji/mnemonics/休", json={"story": "Người tựa gốc cây để nghỉ."}).status_code == 200
    assert c.post("/api/ai/kanji/mnemonic", json=body).json()["saved"] == "Người tựa gốc cây để nghỉ."
    assert c.get("/api/ai/kanji/mnemonics").json()["items"][0]["kanji"] == "休"
    c.delete("/api/ai/kanji/mnemonics/休")
    assert c.get("/api/ai/kanji/mnemonics").json()["items"] == []
    assert c.post("/api/ai/kanji/mnemonic", json={**body, "kanji": "a"}).status_code == 422


def test_mnemonic_ai_and_blocked(ctx, monkeypatch):
    c, db, *_ = ctx
    _ai(monkeypatch, json.dumps({"story": "Một người dựa lưng vào gốc cây nghỉ ngơi. HƯU là nghỉ.", "breakdown": [], "tip": ""}))
    r = c.post("/api/ai/kanji/mnemonic", json={"kanji": "休", "parts": []}).json()
    assert r["source"] == "ai" and r["ai_generated"] is True
    _ai(monkeypatch, json.dumps({"story": "ばか ばか ばか ばか ばか", "breakdown": []}))
    assert c.post("/api/ai/kanji/mnemonic", json={"kanji": "休", "parts": []}).json()["source"] == "template"
    assert any(l["status"] == "blocked" for l in db.tables["ai_logs"])


def test_photo_requires_ai_and_filters_kanji(ctx, monkeypatch):
    c, *_ = ctx
    img = "data:image/png;base64,iVBORw0KGgo="
    assert c.post("/api/ai/kanji/photo", json={"image": img}).status_code == 503
    assert c.post("/api/ai/kanji/photo", json={"image": "data:text/plain;base64,aGk="}).status_code == 422
    _ai(monkeypatch, lambda s, p, kw: json.dumps({"text": "日本語 abc", "kanji": ["日", "本", "語", "x", "日"]}) if kw.get("image") else "{}")
    r = c.post("/api/ai/kanji/photo", json={"image": img}).json()
    assert r["kanji"] == ["日", "本", "語"]


# ---------------------------------------------------------------- UC19
def test_analyze_fallback_and_ai(ctx, monkeypatch):
    c, db, *_ = ctx
    word = db.tables["vocabulary"][0]
    r = c.post("/api/ai/grammar/analyze", json={"sentence": f"{word['word']}は日本へ行きます。"}).json()
    texts = [x["text"] for x in r["chunks"]]
    assert r["source"] == "course" and word["word"] in texts and "は" in texts and "ます" in texts
    assert next(x for x in r["chunks"] if x["text"] == word["word"])["role"] == "Chủ đề"
    assert c.post("/api/ai/grammar/analyze", json={"sentence": "hello"}).status_code == 422
    _ai(monkeypatch, json.dumps({"translation": "Tôi đi Nhật.", "chunks": [{"text": "私は", "role": "Chủ đề"}], "grammar": [], "structure": ""}))
    r = c.post("/api/ai/grammar/analyze", json={"sentence": "私は日本へ行きます。"}).json()
    assert r["source"] == "ai" and r["translation"] == "Tôi đi Nhật."


def test_compare_curated_flip_ai_and_course(ctx, monkeypatch):
    c, db, *_ = ctx
    pairs = c.get("/api/ai/grammar/pairs").json()["pairs"]
    assert len(pairs) >= 8 and all(len(grammar_ai.PAIR_BY_KEY[p["key"]]["quiz"]) == 2 for p in pairs)
    for p in grammar_ai.PAIRS:  # mỗi câu đố có đúng một đáp án nằm trong lựa chọn
        assert all(q["answer"] in q["options"] for q in p["quiz"])
    r = c.post("/api/ai/grammar/compare", json={"a": "が", "b": "は"}).json()
    assert r["source"] == "course" and r["a"] == "が" and r["rows"][0]["a"].startswith("Chủ ngữ")
    g = db.tables["grammar_points"]
    r = c.post("/api/ai/grammar/compare", json={"a": g[0]["pattern"], "b": g[1]["pattern"]}).json()
    assert r["source"] == "course" and r["rows"][0]["aspect"] == "Nghĩa"
    assert c.post("/api/ai/grammar/compare", json={"a": "〜ばかり", "b": "〜だけ"}).status_code == 404
    good = {"summary": "khác", "rows": [{"aspect": "x", "a": "1", "b": "2"}], "examples": {"a": [], "b": []}, "tip": "", "quiz": [{"question": "?", "options": ["ばかり", "だけ"], "answer": "だけ", "explain": ""}]}
    _ai(monkeypatch, json.dumps(good))
    r = c.post("/api/ai/grammar/compare", json={"a": "〜ばかり", "b": "〜だけ"}).json()
    assert r.get("source") == "ai", r
    bad = {**good, "quiz": [{"question": "?", "options": ["a", "b"], "answer": "c"}]}
    _ai(monkeypatch, json.dumps(bad))
    assert c.post("/api/ai/grammar/compare", json={"a": "〜ばかり", "b": "〜だけ"}).status_code == 404


# ---------------------------------------------------------------- UC16.2 / UC16.3
def test_plan_generate_behind_and_weekly(ctx):
    c, db, ids, _ = ctx
    db.tables["profiles"][0]["exam_date"] = (date.today() + timedelta(days=3)).isoformat()
    db.tables["profiles"][0]["daily_minutes"] = 10
    p = c.get("/api/learning/plan").json()
    assert p["progress"] == {"done": 0, "total": 2, "remaining": 2} and p["status"] in ("behind", "on_track")
    assert p["weeks"][0]["lessons"][0]["code"] == "N5_L01" and p["changes"][0].startswith("Kế hoạch đầu tiên")
    assert p["note"] and p["ai_generated"] is False
    db.tables["lesson_progress"] = [{"user_id": "u1", "lesson_id": ids["l1"], "completed_at": "2026-11-01T00:00:00+00:00"}]
    again = c.get("/api/learning/plan").json()  # trong tuần: giữ kế hoạch, cập nhật tiến độ
    assert again["generated_at"] == p["generated_at"] and again["progress"]["done"] == 1
    assert again["weeks"][0]["lessons"][0]["done"] is True
    fresh = c.post("/api/learning/plan/refresh").json()
    assert fresh["generated_at"] != p["generated_at"] and any("xong thêm 1 bài" in x for x in fresh["changes"])
    # lưu đè đúng một dòng (cập nhật thẳng theo id), và nhật ký dự phòng vẫn được ghi
    rows = [r for r in db.tables["ai_items"] if r["kind"] == "plan"]
    assert len(rows) == 1 and rows[0]["content"]["generated_at"] == fresh["generated_at"]
    assert len([x for x in db.tables["ai_logs"] if x["feature"] == "plan" and x["status"] == "fallback"]) == 2


def test_plan_focus_from_mistakes(ctx):
    c, db, *_ = ctx
    q = db.tables["questions"][0]
    db.tables["mistake_items"] = [{"user_id": "u1", "question_id": q["id"], "resolved_at": None}]
    p = c.post("/api/learning/plan/refresh").json()
    assert p["focus"][0]["skill"] == q["skill"] and p["focus"][0]["count"] == 1


# ---------------------------------------------------------------- UC22.2
def test_practice_set_and_requeue(ctx, monkeypatch):
    c, db, ids, _ = ctx
    db.tables["lesson_progress"] = [{"user_id": "u1", "lesson_id": ids["l1"]}]
    s = c.post("/api/srs/practice-set", json={"size": 8}).json()
    assert 4 <= len(s["items"]) <= 8 and all(i["answer"] in i["options"] for i in s["items"])
    assert {i["item_type"] for i in s["items"]} >= {"vocabulary"}
    wrong = s["items"][0]
    r = c.post("/api/srs/practice-set/result", json={"results": [{"item_type": wrong["item_type"], "item_id": wrong["item_id"], "correct": False}]}).json()
    assert r["requeued"] == 1 and db.tables["srs_items"][0]["item_id"] == wrong["item_id"]
    v = db.tables["vocabulary"][0]
    _ai(monkeypatch, json.dumps({"items": [{"word": v["word"], "sentence": "（　）です。", "answer": v["word"], "options": [v["word"], "あ", "い", "う"], "vi": "", "explain": ""}]}))
    s = c.post("/api/srs/practice-set", json={"size": 8}).json()
    assert s["ai_used"] and s["items"][0]["ai_generated"]


# ---------------------------------------------------------------- UC24
def test_assistant_fallbacks(ctx):
    c, db, _, who = ctx
    who["u"] = EDITOR
    v = next(x for x in db.tables["vocabulary"] if x["word"] != x["furigana"])
    passage = f"きょうは{v['word']}について話します。とても大切なことです。"
    r = c.post("/api/admin/content/assist/questions", json={"passage": passage, "level": "N5", "count": 2}).json()
    assert r["source"] == "course" and r["items"] and r["items"][0]["question_text"].startswith(f"文中の「{v['word']}」")
    q = r["items"][0]
    assert sum(o["text"] == v["furigana"] for o in q["options"]) == 1 and q["options"][["A", "B", "C", "D"].index(q["correct_key"])]["text"] == v["furigana"]
    pr = c.post("/api/admin/content/assist/proofread", json={"text": "おかーさん は 学生です.「こんにちは"}).json()
    kinds = {i["issue"] for i in pr["issues"]}
    assert any("ー" in k for k in kinds) and any("chấm" in k for k in kinds) and any("「」" in k for k in kinds)
    who["u"] = LEARNER
    assert c.post("/api/admin/content/assist/proofread", json={"text": "テスト"}).status_code == 403


def test_assistant_ai_questions_validated(ctx, monkeypatch):
    c, _, _, who = ctx
    who["u"] = EDITOR
    ok = {"question_text": "問", "skill": "reading", "options": [{"key": k, "text": t, "explain": "x"} for k, t in zip("ABCD", "1234")], "correct_key": "B", "explanation": "vì"}
    broken = {**ok, "options": ok["options"][:3]}
    _ai(monkeypatch, json.dumps({"items": [ok, broken]}))
    r = c.post("/api/admin/content/assist/questions", json={"passage": "日本語の文章です。" * 3, "level": "N5", "count": 3}).json()
    assert r["source"] == "ai" and len(r["items"]) == 1 and r["dropped"] == 1 and r["items"][0]["ai_generated"]


def test_quota_counts_only_real_ai_calls(ctx, monkeypatch):
    c, db, *_ = ctx
    from datetime import datetime, timezone
    now = datetime.now(timezone.utc).isoformat()
    db.tables["ai_logs"] = [{"user_id": "u1", "feature": "grammar_analyze", "status": "ok", "created_at": now}] * 30
    db.tables["ai_logs"] += [{"user_id": "u1", "feature": "grammar_analyze", "status": "fallback", "created_at": now}] * 5
    _ai(monkeypatch, "{}")
    assert c.post("/api/ai/grammar/analyze", json={"sentence": "私は学生です。"}).status_code == 429


# ---------------------------------------------------------------- sổ từ, truyện đọc
def test_notebook_and_reader_progress(ctx, monkeypatch):
    from app.modules.learning import notebook
    c, db, *_ = ctx
    monkeypatch.setattr(notebook.activity, "get_admin_client", lambda: db)
    assert c.put("/api/learning/notebook/学校", json={"r": "がっこう", "vi": "trường học", "level": "N5", "source": "tu-dien"}).status_code == 200
    c.put("/api/learning/notebook/電車", json={"r": "でんしゃ", "vi": "tàu điện"})
    items = c.get("/api/learning/notebook").json()["items"]
    assert {i["w"] for i in items} == {"学校", "電車"} and items[0]["vi"]
    assert c.put("/api/learning/notebook/abc", json={"r": "", "vi": ""}).status_code == 422
    c.delete("/api/learning/notebook/学校")
    assert [i["w"] for i in c.get("/api/learning/notebook").json()["items"]] == ["電車"]
    r = c.put("/api/learning/readers/watashi-no-ichinichi/progress", json={"score": 1, "total": 2, "minutes": 5}).json()
    r = c.put("/api/learning/readers/watashi-no-ichinichi/progress", json={"score": 0, "total": 2, "minutes": 3}).json()
    assert r["best"] == 1 and r["times"] == 2
    assert c.get("/api/learning/readers/progress").json()["watashi-no-ichinichi"]["best"] == 1
    assert db.tables["study_days"][0]["minutes"] == 8
    assert c.put("/api/learning/readers/BAD ID/progress", json={"score": 0, "total": 1}).status_code == 422


# ---------------------------------------------------------------- sổ từ, nghe chép vào lịch ôn
def _due_now(db):
    for it in db.tables.get("srs_items", []):
        it["due_at"] = "2020-01-01T00:00:00+00:00"


def test_notebook_words_go_into_review(ctx, monkeypatch):
    from app.modules.learning import notebook
    c, db, *_ = ctx
    monkeypatch.setattr(notebook.activity, "get_admin_client", lambda: db)
    db.tables.setdefault("srs_items", [])
    r = c.put("/api/learning/notebook/学校", json={"r": "がっこう", "vi": "trường học", "level": "N5"}).json()
    assert r["in_review"] is True
    # lưu lại lần nữa: không thêm thẻ trùng
    c.put("/api/learning/notebook/学校", json={"r": "がっこう", "vi": "trường học (sửa)"})
    notes = [i for i in db.tables["srs_items"] if i["item_type"] == "note"]
    assert len(notes) == 1
    _due_now(db)
    cards = [x for x in c.get("/api/srs/today").json()["cards"] if x["item_type"] == "note"]
    assert cards and cards[0]["front"]["jp"] == "学校" and cards[0]["back"]["meaning"] == "trường học (sửa)"
    sid = "00000000-0000-0000-0000-000000000001"
    r = c.post("/api/srs/review", json={"item_type": "note", "item_id": cards[0]["item_id"], "session_id": sid, "rating": "good"})
    assert r.status_code == 200 and r.json()["interval_days"] >= 1
    assert c.get("/api/srs/stats").json()["note"]["total"] == 1
    c.delete("/api/learning/notebook/学校")
    assert not [i for i in db.tables["srs_items"] if i["item_type"] == "note"]


def test_dictation_mistakes_go_into_review(ctx, monkeypatch):
    from app.modules.learning import notebook
    c, db, *_ = ctx
    monkeypatch.setattr(notebook.activity, "get_admin_client", lambda: db)
    db.tables.setdefault("srs_items", [])
    body = {"ja": "毎日学校へ行きます。", "kana": "まいにちがっこうへいきます。", "vi": "Mỗi ngày tôi đi học.", "story": "watashi-no-ichinichi", "plays": 2}
    r = c.post("/api/learning/dictation", json={**body, "score": 100}).json()
    assert r["in_review"] is False and r["stats"] == {"done": 1, "perfect": 1, "avg": 100}
    r = c.post("/api/learning/dictation", json={**body, "ja": "雨が降っています。", "kana": "あめがふっています。", "score": 60}).json()
    assert r["in_review"] is True and r["stats"]["avg"] == 80
    _due_now(db)
    card = next(x for x in c.get("/api/srs/today").json()["cards"] if x["item_type"] == "sentence")
    assert card["mode"] == "listen" and card["front"]["audio"] == "あめがふっています。" and card["back"]["meaning"]
    assert c.get("/api/learning/dictation/stats").json()["done"] == 2
    assert c.post("/api/learning/dictation", json={**body, "ja": "abc", "score": 50}).status_code == 422


# ---------------------------------------------------------------- hướng dẫn đã xem, kiểm tra kết nối AI
def test_tours_seen_sync(ctx):
    c, *_ = ctx
    assert c.get("/api/profile/tours").json() == {"seen": []}
    c.put("/api/profile/tours", json={"seen": ["chao-mung", "BAD ID!"]})
    assert c.put("/api/profile/tours", json={"seen": ["tu-dien"]}).json()["seen"] == ["chao-mung", "tu-dien"]
    assert c.put("/api/profile/tours", json={"seen": [], "reset": True}).json()["seen"] == []


def test_admin_ai_connection_test(ctx, monkeypatch):
    c, _, _, who = ctx
    assert c.post("/api/admin/ai/test").status_code == 403
    who["u"] = CurrentUser(id="a1", email="qt@test.vn", role="superadmin")
    r = c.post("/api/admin/ai/test").json()
    assert r["ok"] is False and "Chưa điền" in r["message"]

    _ai(monkeypatch, "con mèo")
    r = c.post("/api/admin/ai/test").json()
    assert r["ok"] is True and r["reply"] == "con mèo"

    def boom(*a, **kw):
        raise provider.AIUnavailable("x", http_status=404)
    monkeypatch.setattr(provider, "ask", boom)
    r = c.post("/api/admin/ai/test").json()
    assert r["ok"] is False and r["http_status"] == 404 and "AI_MODEL" in r["message"]


def test_provider_reports_http_status(monkeypatch):
    import httpx
    monkeypatch.setattr(provider.settings, "ai_provider", "gemini")
    monkeypatch.setattr(provider.settings, "ai_api_key", "k")
    monkeypatch.setattr(provider.settings, "ai_model", "")
    seen = {}

    def fake_post(url, **kw):
        seen["url"] = url
        return httpx.Response(429, request=httpx.Request("POST", url))
    monkeypatch.setattr(provider.httpx, "post", fake_post)
    with pytest.raises(provider.AIUnavailable) as e:
        provider.ask("s", "p")
    assert e.value.http_status == 429 and "gemini-3.8-flash" in seen["url"]
