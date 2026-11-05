"""Test UC17 (AI Kaiwa: hạn mức, kịch bản dự phòng, AI, lọc an toàn) và UC18 (chấm phát âm theo mora)."""
import json

import pytest
from fastapi.testclient import TestClient

from app.core.security import CurrentUser, get_current_user
from app.main import app
from app.modules.ai import kaiwa, provider, pronunciation
from tests.fake_supabase import FakeSupabase


@pytest.fixture
def ctx(monkeypatch):
    db = FakeSupabase()
    db.tables["vocabulary"] = [{"word": "学生", "furigana": "がくせい"}, {"word": "雨", "furigana": "あめ"}]
    for mod in (kaiwa, pronunciation):
        monkeypatch.setattr(mod, "get_admin_client", lambda: db)
    monkeypatch.setattr(provider.settings, "ai_provider", "")
    pronunciation._vocab_cache.update(at=0.0, pairs=[])
    app.dependency_overrides[get_current_user] = lambda: CurrentUser(id="u1", email="hv@test.vn", role="learner")
    yield TestClient(app), db
    app.dependency_overrides.clear()


def _logs_now(db):
    from datetime import datetime, timezone

    for r in db.tables.get("ai_logs", []):
        r["created_at"] = datetime.now(timezone.utc).isoformat()


def test_script_mode_full_scenario(ctx):
    client, db = ctx
    st = client.post("/api/ai/kaiwa/start", json={"scenario": "goi-mon"}).json()
    assert st["mode"] == "script" and st["reply"]["ja"].startswith("いらっしゃいませ") and st["suggestions"]
    history = [{"role": "ai", "text": st["reply"]["ja"]}]
    bad = client.post("/api/ai/kaiwa/turn", json={"scenario": "goi-mon", "history": history, "text": "はい"}).json()
    assert bad["feedback"]["ok"] is False and bad["feedback"]["correction"]
    history += [{"role": "user", "text": "はい"}, {"role": "ai", "text": bad["reply"]["ja"]}]
    answers = ["二人です。", "ラーメンを二つください。", "お水をください。", "いただきます。", "カードでお願いします。"]
    for a in answers:
        r = client.post("/api/ai/kaiwa/turn", json={"scenario": "goi-mon", "history": history, "text": a}).json()
        assert r["feedback"]["ok"], a
        history += [{"role": "user", "text": a}, {"role": "ai", "text": r["reply"]["ja"]}]
    assert r["done"] is True
    s = client.post("/api/ai/kaiwa/summary", json={"scenario": "goi-mon", "history": history, "used_suggestions": 0}).json()
    by = {c["key"]: c["score"] for c in s["criteria"]}
    assert len(s["criteria"]) == 5 and by["task"] == 5 and by["politeness"] >= 4


def test_three_sessions_per_day(ctx):
    client, db = ctx
    for _ in range(3):
        assert client.post("/api/ai/kaiwa/start", json={"scenario": "hoi-duong"}).status_code == 200
        _logs_now(db)
    assert client.post("/api/ai/kaiwa/start", json={"scenario": "hoi-duong"}).status_code == 429
    assert client.get("/api/ai/kaiwa/scenarios").json()["sessions_left"] == 0


def test_turn_limit(ctx):
    client, _ = ctx
    history = [{"role": "user", "text": "はい"}] * 20
    assert client.post("/api/ai/kaiwa/turn", json={"scenario": "konbini", "history": history, "text": "はい"}).status_code == 429


def test_ai_mode_and_safety_fallback(ctx, monkeypatch):
    client, db = ctx
    monkeypatch.setattr(provider.settings, "ai_provider", "anthropic")
    monkeypatch.setattr(provider.settings, "ai_api_key", "test")
    good = {"reply_ja": "そうですか。", "reply_kana": "そうですか。", "reply_vi": "Vậy à.", "feedback": {"ok": True, "comment": "Tốt", "correction": None}, "suggestions": [{"ja": "はい", "kana": "はい", "vi": "Vâng"}], "done": False}
    monkeypatch.setattr(provider, "ask", lambda *a, **k: "Đây: " + json.dumps(good, ensure_ascii=False))
    r = client.post("/api/ai/kaiwa/turn", json={"scenario": "tu-gioi-thieu", "history": [], "text": "ミンです。"}).json()
    assert r["mode"] == "ai" and r["reply"]["ai_generated"] is True
    bad = {**good, "reply_ja": "ばか"}
    monkeypatch.setattr(provider, "ask", lambda *a, **k: json.dumps(bad, ensure_ascii=False))
    r = client.post("/api/ai/kaiwa/turn", json={"scenario": "tu-gioi-thieu", "history": [], "text": "ミンです。"}).json()
    assert r["mode"] == "script" and "ばか" not in r["reply"]["ja"]
    assert any(l["status"] == "blocked" for l in db.tables["ai_logs"])


# ---------------------------------------------------------------- phát âm
def test_morae_and_pitch():
    assert pronunciation.morae("きょうしゅっぱつ") == ["きょ", "う", "しゅ", "っ", "ぱ", "つ"]
    assert pronunciation.pitch_pattern(2, 1) == ["H", "L"]
    assert pronunciation.pitch_pattern(4, 3) == ["L", "H", "H", "L"]
    assert pronunciation.pitch_pattern(3, 0) == ["L", "H", "H"]


def test_score_with_kanji_and_tips(ctx):
    client, _ = ctx
    perfect = client.post("/api/ai/pronunciation/score", json={"item_id": "c1", "alternatives": ["私は学生です"]}).json()
    assert perfect["score"] == 100 and perfect["heard_kana"] == "わたしはがくせいです"
    short = client.post("/api/ai/pronunciation/score", json={"item_id": "sensei", "alternatives": ["せんせ"]}).json()
    assert short["score"] < 100 and any("trường âm" in t for t in short["tips"])
    sokuon = client.post("/api/ai/pronunciation/score", json={"item_id": "kitte", "alternatives": ["きて"]}).json()
    assert any("っ" in t for t in sokuon["tips"])
    items = client.get("/api/ai/pronunciation/items").json()
    hashi = next(i for g in items["groups"] for i in g["items"] if i["id"] == "hashi-2")
    assert hashi["pitch"] == ["L", "H"] and hashi["morae"] == ["は", "し"]
