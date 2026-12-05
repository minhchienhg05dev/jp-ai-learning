"""Test API học (UC07-UC10), kiểm tra cuối bài (UC12) và AI giải thích (UC19) với Supabase giả."""
import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.core.security import CurrentUser, get_current_user
from app.main import app
from app.modules.ai import provider
from app.modules.ai import service as ai_service
from app.modules.learning import service as learning_service
from app.modules.progress import activity
from app.modules.quiz import service as quiz_service
from app.modules.srs import service as srs_service
from tests.fake_supabase import FakeSupabase

SEED = json.loads((Path(__file__).resolve().parent.parent / "db/seed/n5_l01.json").read_text(encoding="utf-8"))


def _seed(db: FakeSupabase) -> dict:
    """Nạp bài 1 (từ file seed thật) và một bài 2 trống vào database giả."""
    db.tables["roadmaps"] = [{"id": "r1", "code": "ROADMAP_N5", "title": "N5", "level": "N5", "status": "published"}]
    db.tables["milestones"] = [{"id": "m1", "roadmap_id": "r1", "order_no": 1, "title": "Chặng 1", "pass_ratio": 0.8}]
    l1, l2 = "11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222"
    db.tables["lessons"] = [
        {"id": l1, "code": "N5_L01", "milestone_id": "m1", "order_no": 1, "title": "Bài 1", "level": "N5", "status": "published"},
        {"id": l2, "code": "N5_L02", "milestone_id": "m1", "order_no": 2, "title": "Bài 2", "level": "N5", "status": "published"},
    ]
    db.tables["vocabulary"] = [{"id": f"v{i}", "lesson_id": l1, **v} for i, v in enumerate(SEED["vocabulary"])]
    db.tables["kanji"] = [{"id": f"k{i}", "lesson_id": l1, **k} for i, k in enumerate(SEED["kanji"])]
    db.tables["grammar_points"] = [
        {"id": f"g{i}", "lesson_id": l1, **{k: v for k, v in g.items()}} for i, g in enumerate(SEED["grammar"])
    ]
    db.tables["questions"] = [
        {"id": f"3333333{i}-3333-4333-8333-333333333333", "lesson_id": l1, "level": "N5", "status": "published", **q}
        for i, q in enumerate(SEED["questions"])
    ]
    return {"l1": l1, "l2": l2}


@pytest.fixture
def ctx(monkeypatch):
    db = FakeSupabase()
    ids = _seed(db)
    for mod in (learning_service, quiz_service, ai_service, srs_service, activity):
        monkeypatch.setattr(mod, "get_admin_client", lambda: db)
    app.dependency_overrides[get_current_user] = lambda: CurrentUser(id="u1", email="hv@test.vn", role="learner")
    yield TestClient(app), db, ids
    app.dependency_overrides.clear()


def _answers(start: dict, wrong: int = 0) -> list[dict]:
    """Trả lời đúng hết, trừ `wrong` câu đầu chọn sai."""
    db_q = {q["code"]: q for q in SEED["questions"]}
    out = []
    for i, q in enumerate(start["questions"]):
        correct = db_q[q["code"]]["correct_key"]
        key = next(o["key"] for o in q["options"] if o["key"] != correct) if i < wrong else correct
        out.append({"question_id": q["id"], "chosen_key": key})
    return out


# ---------------------------------------------------------------- learning
def test_roadmap_first_lesson_open_second_locked(ctx):
    client, _, _ = ctx
    r = client.get("/api/learning/my-roadmap")
    assert r.status_code == 200
    lessons = r.json()["milestones"][0]["lessons"]
    assert [(l["code"], l["is_unlocked"]) for l in lessons] == [("N5_L01", True), ("N5_L02", False)]


def test_lesson_detail_and_locked_lesson(ctx):
    client, _, ids = ctx
    r = client.get(f"/api/learning/lessons/{ids['l1']}")
    assert r.status_code == 200
    body = r.json()
    assert len(body["vocabulary"]) == 5 and len(body["kanji"]) == 3 and len(body["grammar"]) == 3
    assert client.get(f"/api/learning/lessons/{ids['l2']}").status_code == 403


def test_mark_progress(ctx):
    client, _, ids = ctx
    r = client.post(f"/api/learning/lessons/{ids['l1']}/progress", json={"part": "vocab"})
    assert r.status_code == 200 and r.json()["vocab_done"] is True
    assert client.post(f"/api/learning/lessons/{ids['l1']}/progress", json={"part": "abc"}).status_code == 422


# ---------------------------------------------------------------- quiz
def test_quiz_hides_answers(ctx):
    client, _, ids = ctx
    start = client.post(f"/api/quiz/lessons/{ids['l1']}/start").json()
    assert len(start["questions"]) == 5
    text = json.dumps(start)
    assert "correct_key" not in text and "explain" not in text


def test_quiz_locked_lesson(ctx):
    client, _, ids = ctx
    assert client.post(f"/api/quiz/lessons/{ids['l2']}/start").status_code == 403


def test_quiz_fail_then_pass_unlocks_next(ctx):
    client, db, ids = ctx
    # Lần 1: sai 2/5 -> 0.6 < 0.8, chưa đạt; câu sai vào sổ tay (sai 1/5 = 0.8 vẫn đạt)
    s1 = client.post(f"/api/quiz/lessons/{ids['l1']}/start").json()
    r1 = client.post(f"/api/quiz/attempts/{s1['attempt_id']}/submit", json={"answers": _answers(s1, wrong=2)}).json()
    assert r1["correct"] == 3 and r1["passed"] is False and r1["newly_completed"] is False
    wrong = next(d for d in r1["details"] if not d["is_correct"])
    assert wrong["explanation"] and all(o["explain"] for o in wrong["options"])
    assert len(client.get("/api/quiz/mistakes").json()) == 2
    assert client.get(f"/api/learning/lessons/{ids['l2']}").status_code == 403

    # Nộp lại cùng lượt -> 409
    again = client.post(f"/api/quiz/attempts/{s1['attempt_id']}/submit", json={"answers": _answers(s1)})
    assert again.status_code == 409

    # Lần 2: đúng hết -> đạt, bài 2 mở khoá; câu trong sổ tay mới đúng 1 lần nên vẫn còn
    s2 = client.post(f"/api/quiz/lessons/{ids['l1']}/start").json()
    r2 = client.post(f"/api/quiz/attempts/{s2['attempt_id']}/submit", json={"answers": _answers(s2)}).json()
    assert r2["passed"] is True and r2["newly_completed"] is True
    assert client.get(f"/api/learning/lessons/{ids['l2']}").status_code == 200
    assert len(client.get("/api/quiz/mistakes").json()) == 2

    # Lần 3: đúng tiếp -> đúng 2 lần liên tiếp ở 2 lượt khác nhau -> gỡ khỏi sổ tay (BR19)
    s3 = client.post(f"/api/quiz/lessons/{ids['l1']}/start").json()
    r3 = client.post(f"/api/quiz/attempts/{s3['attempt_id']}/submit", json={"answers": _answers(s3)}).json()
    assert r3["newly_completed"] is False
    assert client.get("/api/quiz/mistakes").json() == []
    prog = db.tables["lesson_progress"][0]
    assert prog["best_ratio"] == 1.0 and prog["practice_done"] is True


def test_submit_other_users_attempt(ctx):
    client, _, ids = ctx
    s = client.post(f"/api/quiz/lessons/{ids['l1']}/start").json()
    app.dependency_overrides[get_current_user] = lambda: CurrentUser(id="u2", email=None, role="learner")
    assert client.post(f"/api/quiz/attempts/{s['attempt_id']}/submit", json={"answers": []}).status_code == 404


# ---------------------------------------------------------------- AI giải thích
def _wrong_q():
    q = SEED["questions"][0]
    wrong = next(o["key"] for o in q["options"] if o["key"] != q["correct_key"])
    return "33333330-3333-4333-8333-333333333333", wrong


def test_explain_fallback_when_ai_off(ctx, monkeypatch):
    client, db, _ = ctx
    monkeypatch.setattr(provider.settings, "ai_provider", "")
    qid, wrong = _wrong_q()
    r = client.post("/api/ai/explain", json={"question_id": qid, "chosen_key": wrong}).json()
    assert r["source"] == "fallback" and r["ai_generated"] is False
    assert "Đáp án đúng là A" in r["content"]
    assert db.tables["ai_logs"][0]["status"] == "fallback"


def test_explain_with_ai_and_rating(ctx, monkeypatch):
    client, db, _ = ctx
    monkeypatch.setattr(provider.settings, "ai_provider", "anthropic")
    monkeypatch.setattr(provider.settings, "ai_api_key", "test")
    monkeypatch.setattr(provider, "ask", lambda system, prompt, max_tokens=500: "Giải thích từ AI")
    qid, wrong = _wrong_q()
    r = client.post("/api/ai/explain", json={"question_id": qid, "chosen_key": wrong}).json()
    assert r == {"content": "Giải thích từ AI", "source": "ai", "ai_generated": True, "log_id": r["log_id"]}
    assert client.post(f"/api/ai/logs/{r['log_id']}/rating", json={"rating": "helpful"}).status_code == 204
    assert db.tables["ai_logs"][0]["user_rating"] == "helpful"


def test_explain_daily_limit(ctx, monkeypatch):
    client, db, _ = ctx
    monkeypatch.setattr(provider.settings, "ai_provider", "anthropic")
    monkeypatch.setattr(provider.settings, "ai_api_key", "test")
    monkeypatch.setattr(ai_service, "_used_today", lambda db, uid: 30)
    qid, wrong = _wrong_q()
    assert client.post("/api/ai/explain", json={"question_id": qid, "chosen_key": wrong}).status_code == 429


def test_explain_uses_cache(ctx):
    client, db, _ = ctx
    qid, wrong = _wrong_q()
    db.tables["ai_explanations"] = [{"question_id": qid, "chosen_key": wrong, "content": "Bản đã duyệt"}]
    r = client.post("/api/ai/explain", json={"question_id": qid, "chosen_key": wrong}).json()
    assert r["source"] == "cache" and r["content"] == "Bản đã duyệt"
