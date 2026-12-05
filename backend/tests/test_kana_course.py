"""Test chặng chữ cái (migration 005, module kana) với Supabase giả.

Database giả nạp 25 bài N5 từ file seed thật (chặng 3 - 7) rồi thêm 2 chặng chữ cái như migration 005 làm.
"""
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from app.core.security import CurrentUser, get_current_user
from app.main import app
from app.modules.exam import service as exam_service
from app.modules.guest_test import service as guest_service
from app.modules.kana import service as kana_service
from app.modules.learning import service as learning_service
from app.modules.progress import activity
from app.modules.quiz import service as quiz_service
from scripts import import_seed
from tests.fake_supabase import FakeSupabase

LEARNER = CurrentUser(id="u1", email="hv@test.vn", role="learner")


def _add_kana(db: FakeSupabase) -> list[str]:
    """Giống migration 005: chặng 1, 2 là Hiragana, Katakana, mỗi chặng 5 bài kind = 'kana'."""
    rm = next(r for r in db.tables["roadmaps"] if r["code"] == "ROADMAP_N5")
    assert sorted(m["order_no"] for m in db.tables["milestones"]) == [3, 4, 5, 6, 7]
    db.tables["milestones"] += [
        {"id": "mk1", "roadmap_id": rm["id"], "order_no": 1, "title": "Nhập môn 1: Hiragana", "pass_ratio": 0.8},
        {"id": "mk2", "roadmap_id": rm["id"], "order_no": 2, "title": "Nhập môn 2: Katakana", "pass_ratio": 0.8},
    ]
    ids = []
    for i in range(1, 11):
        lid = f"0000000{i - 1}-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
        db.tables["lessons"].append(
            {
                "id": lid,
                "code": f"N5_K{i:02d}",
                "milestone_id": "mk1" if i <= 5 else "mk2",
                "order_no": i if i <= 5 else i - 5,
                "title": f"Bài chữ cái {i}",
                "level": "N5",
                "status": "published",
                "kind": "kana",
            }
        )
        ids.append(lid)
    return ids


@pytest.fixture
def ctx(monkeypatch):
    db = FakeSupabase()
    state: dict = {}
    for _, data in import_seed.load_files(import_seed.level_files("N5")):
        import_seed.import_one(db, data, state)
    kana_ids = _add_kana(db)
    for mod in (learning_service, kana_service, activity, quiz_service, exam_service, guest_service):
        monkeypatch.setattr(mod, "get_admin_client", lambda: db)
    app.dependency_overrides[get_current_user] = lambda: LEARNER
    yield TestClient(app), db, kana_ids
    app.dependency_overrides.clear()


def _lessons(client) -> list[dict]:
    rm = client.get("/api/learning/my-roadmap").json()
    return [l for ms in rm["milestones"] for l in ms["lessons"]]


def _lid(db, code: str) -> str:
    return next(l["id"] for l in db.tables["lessons"] if l["code"] == code)


# ---------------------------------------------------------------- lộ trình
def test_roadmap_starts_with_kana(ctx):
    client, _, _ = ctx
    rm = client.get("/api/learning/my-roadmap").json()
    assert [m["title"] for m in rm["milestones"][:2]] == ["Nhập môn 1: Hiragana", "Nhập môn 2: Katakana"]
    lessons = _lessons(client)
    assert len(lessons) == 35
    assert [l["code"] for l in lessons[:11]] == [f"N5_K{i:02d}" for i in range(1, 11)] + ["N5_L01"]
    assert lessons[0]["kind"] == "kana" and lessons[10]["kind"] == "standard"
    assert [l["is_unlocked"] for l in lessons[:2]] == [True, False]


# ---------------------------------------------------------------- bước đang học
def test_state_save_and_resume(ctx):
    client, _, ids = ctx
    r = client.get(f"/api/kana/lessons/{ids[0]}")
    assert r.status_code == 200
    body = r.json()
    assert body["state"] is None and body["progress"]["is_completed"] is False
    assert body["lesson"]["milestone_title"] == "Nhập môn 1: Hiragana" and body["lesson"]["pass_ratio"] == 0.8
    assert body["next_lesson"]["code"] == "N5_K02" and body["next_lesson"]["kind"] == "kana"

    step = {"group": 2, "phase": "listen", "queue": ["か", "き"]}
    assert client.put(f"/api/kana/lessons/{ids[0]}/state", json={"state": step}).status_code == 200
    assert client.get(f"/api/kana/lessons/{ids[0]}").json()["state"] == step  # tải lại trang vẫn học tiếp


def test_locked_standard_and_oversized(ctx):
    client, db, ids = ctx
    assert client.get(f"/api/kana/lessons/{ids[1]}").status_code == 403  # bài 2 còn khoá
    assert client.put(f"/api/kana/lessons/{ids[1]}/state", json={"state": {}}).status_code == 403
    # bài thường không đi qua API chữ cái (mở khoá bài thường trước để kiểm tra đúng lỗi 409)
    for lid in ids:
        db.tables.setdefault("lesson_progress", []).append({"user_id": "u1", "lesson_id": lid, "completed_at": "2026-11-27"})
    assert client.get(f"/api/kana/lessons/{_lid(db, 'N5_L01')}").status_code == 409
    big = {"x": "あ" * 20_000}
    assert client.put(f"/api/kana/lessons/{ids[0]}/state", json={"state": big}).status_code == 422


# ---------------------------------------------------------------- chữ cần ôn
def test_answers_go_to_kana_review_not_mistake_notebook(ctx):
    client, db, _ = ctx
    items = [{"kana": "あ", "correct": True}, {"kana": "ぬ", "correct": False}, {"kana": "きゃ", "correct": False}]
    assert client.post("/api/kana/answers", json={"items": items}).json() == {"saved": 3}
    rows = {r["kana"]: r for r in db.tables["kana_progress"]}
    assert rows["あ"]["streak"] == 1 and rows["あ"]["correct"] == 1
    assert rows["ぬ"]["wrong"] == 1 and rows["ぬ"]["streak"] == 0
    # không đụng sổ tay lỗi sai, lịch ôn tập của bài thường
    assert not db.tables.get("mistake_items") and not db.tables.get("srs_items")

    rv = client.get("/api/kana/review").json()
    assert {x["kana"] for x in rv["due"]} == {"ぬ", "きゃ"}  # あ đúng nên 1 ngày sau mới ôn
    assert rv["stats"] == {"seen": 3, "mastered": 0, "weak": 2}

    # luyện đúng ở trang Chữ cần ôn thì chữ được gỡ khỏi danh sách
    client.post("/api/kana/answers", json={"items": [{"kana": "ぬ", "correct": True}], "review": True})
    rv = client.get("/api/kana/review").json()
    assert {x["kana"] for x in rv["due"]} == {"きゃ"} and rv["stats"]["mastered"] == 0


def _at(monkeypatch, when):
    monkeypatch.setattr(kana_service, "_now", lambda: when)


def test_correct_many_times_in_one_session_is_not_mastered(ctx, monkeypatch):
    client, db, _ = ctx
    t0 = datetime(2026, 11, 27, 3, 0, tzinfo=timezone.utc)  # 10 giờ sáng giờ Việt Nam
    _at(monkeypatch, t0)
    for _ in range(5):
        client.post("/api/kana/answers", json={"items": [{"kana": "か", "correct": True}]})
    row = next(r for r in db.tables["kana_progress"] if r["kana"] == "か")
    assert row["correct"] == 5 and row["streak"] == 1  # chỉ lần đầu được tính vào chuỗi

    # mỗi lần ôn đúng khi tới hạn (1, 3, 7 ngày) thì chuỗi +1; đủ 3 là đã thuộc
    for days in (1, 4):
        _at(monkeypatch, t0 + timedelta(days=days, minutes=1))
        client.post("/api/kana/answers", json={"items": [{"kana": "か", "correct": True}]})
    assert client.get("/api/kana/review").json()["stats"]["mastered"] == 1


def test_wrong_then_right_in_lesson_stays_in_review_today(ctx, monkeypatch):
    client, _, _ = ctx
    t0 = datetime(2026, 11, 27, 3, 0, tzinfo=timezone.utc)
    _at(monkeypatch, t0)
    client.post("/api/kana/answers", json={"items": [{"kana": "シ", "correct": False}]})
    _at(monkeypatch, t0 + timedelta(minutes=5))
    client.post("/api/kana/answers", json={"items": [{"kana": "シ", "correct": True}]})  # bước sau của bài học
    assert [x["kana"] for x in client.get("/api/kana/review").json()["due"]] == ["シ"]

    # sang ngày hôm sau (giờ Việt Nam) trả lời đúng trong bài thì được tính bình thường
    _at(monkeypatch, t0 + timedelta(days=1))
    client.post("/api/kana/answers", json={"items": [{"kana": "シ", "correct": True}]})
    assert client.get("/api/kana/review").json()["due"] == []


def test_answers_reject_non_kana(ctx):
    client, _, _ = ctx
    for bad in ("a", "学", "ああああ", ""):
        r = client.post("/api/kana/answers", json={"items": [{"kana": bad, "correct": True}]})
        assert r.status_code == 422, bad
    assert client.post("/api/kana/answers", json={"items": [{"kana": "ヴ", "correct": True}, {"kana": "コー", "correct": True}]}).status_code == 200


# ---------------------------------------------------------------- hoàn thành bài
def test_complete_unlocks_next_and_clears_state(ctx):
    client, db, ids = ctx
    client.put(f"/api/kana/lessons/{ids[0]}/state", json={"state": {"group": 3}})

    r = client.post(f"/api/kana/lessons/{ids[0]}/complete", json={"ratio": 0.7}).json()
    assert r["passed"] is False and r["progress"]["is_completed"] is False and r["next_lesson"] is None
    assert _lessons(client)[1]["is_unlocked"] is False
    assert client.get(f"/api/kana/lessons/{ids[0]}").json()["state"] == {"group": 3}  # chưa đạt thì giữ bước học

    r = client.post(f"/api/kana/lessons/{ids[0]}/complete", json={"ratio": 0.9}).json()
    assert r["passed"] is True and r["progress"] == {"is_completed": True, "best_ratio": 0.9}
    assert r["next_lesson"]["code"] == "N5_K02"
    assert _lessons(client)[1]["is_unlocked"] is True
    assert client.get(f"/api/kana/lessons/{ids[0]}").json()["state"] is None

    # làm lại điểm thấp hơn không mất hoàn thành, không giảm điểm cao nhất
    r = client.post(f"/api/kana/lessons/{ids[0]}/complete", json={"ratio": 0.5}).json()
    assert r["progress"] == {"is_completed": True, "best_ratio": 0.9}
    assert client.post(f"/api/kana/lessons/{ids[0]}/complete", json={"ratio": 1.5}).status_code == 422


def test_last_kana_lesson_leads_to_first_grammar_lesson(ctx):
    client, db, ids = ctx
    for lid in ids[:9]:
        db.tables.setdefault("lesson_progress", []).append({"user_id": "u1", "lesson_id": lid, "completed_at": "2026-11-27"})
    r = client.post(f"/api/kana/lessons/{ids[9]}/complete", json={"ratio": 1}).json()
    assert r["next_lesson"]["code"] == "N5_L01" and r["next_lesson"]["kind"] == "standard"
    assert client.get(f"/api/learning/lessons/{_lid(db, 'N5_L01')}").status_code == 200


# ---------------------------------------------------------------- test bỏ qua chặng chữ cái
def test_skip_test(ctx):
    client, _, _ = ctx
    assert client.post("/api/kana/skip", json={"correct": 10, "total": 10}).json()["passed"] is False  # quá ít câu
    assert client.post("/api/kana/skip", json={"correct": 17, "total": 20}).json()["passed"] is False  # 85%
    assert client.post("/api/kana/skip", json={"correct": 21, "total": 20}).status_code == 422
    r = client.post("/api/kana/skip", json={"correct": 19, "total": 20}).json()
    assert r["passed"] is True and r["opened"] == 10
    lessons = _lessons(client)
    assert all(l["is_completed"] for l in lessons[:10]) and lessons[10]["is_unlocked"] and not lessons[11]["is_unlocked"]
    assert client.post("/api/kana/skip", json={"correct": 20, "total": 20}).json()["opened"] == 0  # làm lại không mở thêm


# ---------------------------------------------------------------- test đầu vào, thi thử
def _run_placement(client, db, right: bool) -> tuple[str, dict]:
    view = client.post("/api/placement/start").json()
    aid = view["attempt_id"]
    while not view["finished"]:
        qid = view["question"]["id"]
        q = next(q for q in db.tables["questions"] if q["id"] == qid)
        key = q["correct_key"] if right else next(o["key"] for o in q["options"] if o["key"] != q["correct_key"])
        view = client.post(f"/api/placement/{aid}/answer", json={"question_id": qid, "chosen_key": key}).json()
    return aid, view


def test_placement_counts_grammar_lessons_only(ctx):
    client, db, _ = ctx
    _, view = _run_placement(client, db, right=False)
    r = view["result"]
    assert r["total_lessons"] == 25 and r["start_lesson"]["code"] == "N5_L01"


def test_placement_apply_also_opens_kana(ctx):
    client, db, _ = ctx
    aid, view = _run_placement(client, db, right=True)
    m = view["result"]["mastered_lessons"]
    assert m >= 15
    client.post(f"/api/placement/{aid}/apply")
    lessons = _lessons(client)
    assert all(l["is_completed"] for l in lessons[:10])  # chặng chữ cái
    grammar = lessons[10:]
    assert sum(l["is_completed"] for l in grammar) == m
    assert m == len(grammar) or grammar[m]["is_unlocked"]
