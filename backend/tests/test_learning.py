"""Test module learning: quy tắc mở khoá + 3 API (dùng Supabase giả, không cần mạng)."""
import copy
import json

import pytest
from fastapi.testclient import TestClient

from app.core.security import CurrentUser, get_current_user
from app.main import app
from app.modules.learning import service
from scripts.import_seed import SEED_DIR, import_file
from tests.fake_supabase import FakeSupabase

LEARNER = CurrentUser(id="user-1", email="a@x.vn", role="learner")
EDITOR = CurrentUser(id="user-2", email="e@x.vn", role="editor")


def seed_lessons(db: FakeSupabase, n: int = 2) -> list[str]:
    """Nạp n bài vào database giả, trả về danh sách id bài theo thứ tự."""
    base = json.loads((SEED_DIR / "n5_l01.json").read_text(encoding="utf-8"))
    import_file(db, base)
    for i in range(2, n + 1):
        d = copy.deepcopy(base)
        d.pop("roadmap")
        d["milestone"] = {"order_no": 1}
        d["lesson"].update(code=f"N5_L0{i}", order_no=i, title=f"Bài {i}", is_sample=False)
        for q in d["questions"]:
            q["code"] = q["code"].replace("L01", f"L0{i}")
        import_file(db, d)
    return [l["id"] for l in sorted(db.rows("lessons"), key=lambda l: l["order_no"])]


def complete(db: FakeSupabase, user_id: str, lesson_id: str):
    db.rows("lesson_progress").append(
        {"user_id": user_id, "lesson_id": lesson_id, "best_ratio": 0.9, "completed_at": "2026-10-29T00:00:00+00:00"}
    )


@pytest.fixture
def env(monkeypatch):
    db = FakeSupabase()
    monkeypatch.setattr("app.modules.learning.router.get_admin_client", lambda: db)
    state = {"user": LEARNER}
    app.dependency_overrides[get_current_user] = lambda: state["user"]
    yield db, state, TestClient(app)
    app.dependency_overrides.clear()


# ---------- hàm thuần ----------
def test_unlock_rule_pure_function():
    lessons = [{"id": "a"}, {"id": "b"}, {"id": "c"}]
    assert service.compute_unlocks(lessons, {}) == {"a": True, "b": False, "c": False}
    done_a = {"a": {"completed_at": "x"}}
    assert service.compute_unlocks(lessons, done_a) == {"a": True, "b": True, "c": False}
    # chưa đạt ngưỡng (có tiến độ nhưng chưa completed_at) thì bài sau vẫn khoá
    assert service.compute_unlocks(lessons, {"a": {"best_ratio": 0.5}})["b"] is False


def test_lessons_are_ordered_by_milestone_then_lesson():
    ms = [{"id": "m2", "order_no": 2}, {"id": "m1", "order_no": 1}]
    ls = [
        {"id": "x", "milestone_id": "m2", "order_no": 1},
        {"id": "y", "milestone_id": "m1", "order_no": 2},
        {"id": "z", "milestone_id": "m1", "order_no": 1},
        {"id": "w", "milestone_id": "khac", "order_no": 1},  # không thuộc lộ trình
    ]
    assert [l["id"] for l in service.order_lessons(ms, ls)] == ["z", "y", "x"]


# ---------- GET /my-roadmap ----------
def test_my_roadmap_without_published_roadmap_is_404(env):
    _, _, client = env
    res = client.get("/api/learning/my-roadmap")
    assert res.status_code == 404
    assert "chưa có lộ trình" in res.json()["detail"]


def test_my_roadmap_first_lesson_open_others_locked(env):
    db, _, client = env
    ids = seed_lessons(db, 3)
    res = client.get("/api/learning/my-roadmap")
    assert res.status_code == 200
    body = res.json()
    assert body["roadmap"]["code"] == "ROADMAP_N5"
    assert body["total_lessons"] == 3 and body["completed_lessons"] == 0
    flags = [(l["code"], l["is_unlocked"]) for m in body["milestones"] for l in m["lessons"]]
    assert flags == [("N5_L01", True), ("N5_L02", False), ("N5_L03", False)]
    assert body["next_lesson_id"] == ids[0]
    # người dùng được gán lộ trình đang học
    assert len(db.rows("user_roadmaps")) == 1 and db.rows("user_roadmaps")[0]["is_active"] is True
    client.get("/api/learning/my-roadmap")
    assert len(db.rows("user_roadmaps")) == 1  # gọi lại không gán thêm


def test_completing_a_lesson_unlocks_the_next(env):
    db, _, client = env
    ids = seed_lessons(db, 3)
    complete(db, LEARNER.id, ids[0])
    body = client.get("/api/learning/my-roadmap").json()
    flags = [l["is_unlocked"] for m in body["milestones"] for l in m["lessons"]]
    assert flags == [True, True, False]
    assert body["completed_lessons"] == 1
    assert body["next_lesson_id"] == ids[1]


def test_progress_of_other_users_does_not_unlock(env):
    db, _, client = env
    ids = seed_lessons(db, 2)
    complete(db, "nguoi-khac", ids[0])
    body = client.get("/api/learning/my-roadmap").json()
    assert [l["is_unlocked"] for m in body["milestones"] for l in m["lessons"]] == [True, False]


def test_unpublished_lesson_is_hidden(env):
    db, _, client = env
    seed_lessons(db, 2)
    db.rows("lessons")[1]["status"] = "draft"
    body = client.get("/api/learning/my-roadmap").json()
    assert body["total_lessons"] == 1


# ---------- GET /lessons/{id} ----------
def test_lesson_detail_returns_content(env):
    db, _, client = env
    ids = seed_lessons(db, 1)
    res = client.get(f"/api/learning/lessons/{ids[0]}")
    assert res.status_code == 200
    body = res.json()
    assert body["lesson"]["code"] == "N5_L01"
    assert [v["word"] for v in body["vocabulary"]] == ["私", "学生", "先生", "会社員", "日本人"]
    assert [k["character"] for k in body["kanji"]] == ["人", "日", "本"]
    assert len(body["grammar"]) == 3 and len(body["grammar"][0]["examples"]) == 3
    assert body["progress"]["completed"] is False


def test_locked_lesson_returns_403_in_vietnamese(env):
    db, _, client = env
    ids = seed_lessons(db, 2)
    res = client.get(f"/api/learning/lessons/{ids[1]}")
    assert res.status_code == 403
    assert "hoàn thành bài trước" in res.json()["detail"]
    complete(db, LEARNER.id, ids[0])
    assert client.get(f"/api/learning/lessons/{ids[1]}").status_code == 200


def test_admin_can_open_locked_lesson(env):
    db, state, client = env
    ids = seed_lessons(db, 2)
    state["user"] = EDITOR
    assert client.get(f"/api/learning/lessons/{ids[1]}").status_code == 200


def test_sample_lesson_outside_roadmap_is_allowed_other_is_not(env):
    db, _, client = env
    ids = seed_lessons(db, 1)
    lesson = db.rows("lessons")[0]
    lesson["milestone_id"] = None  # bài không thuộc chặng nào
    assert client.get(f"/api/learning/lessons/{ids[0]}").status_code == 200  # is_sample = True
    lesson["is_sample"] = False
    assert client.get(f"/api/learning/lessons/{ids[0]}").status_code == 403


def test_unknown_or_invalid_lesson_id(env):
    _, _, client = env
    assert client.get("/api/learning/lessons/00000000-0000-0000-0000-000000000000").status_code == 404
    assert client.get("/api/learning/lessons/khong-phai-uuid").status_code == 422


# ---------- POST /lessons/{id}/progress ----------
def test_mark_progress_keeps_other_flags(env):
    db, _, client = env
    ids = seed_lessons(db, 1)
    res = client.post(f"/api/learning/lessons/{ids[0]}/progress", json={"part": "vocab"})
    assert res.status_code == 200 and res.json()["vocab_done"] is True
    res = client.post(f"/api/learning/lessons/{ids[0]}/progress", json={"part": "kanji"})
    assert res.json()["vocab_done"] is True and res.json()["kanji_done"] is True
    assert res.json()["grammar_done"] is False
    assert len(db.rows("lesson_progress")) == 1
    body = client.get("/api/learning/my-roadmap").json()
    lesson = body["milestones"][0]["lessons"][0]
    assert lesson["vocab_done"] and lesson["kanji_done"] and not lesson["grammar_done"]


def test_mark_progress_does_not_erase_completion(env):
    db, _, client = env
    ids = seed_lessons(db, 1)
    complete(db, LEARNER.id, ids[0])
    res = client.post(f"/api/learning/lessons/{ids[0]}/progress", json={"part": "grammar"})
    assert res.json()["completed"] is True and res.json()["grammar_done"] is True


def test_mark_progress_on_locked_lesson_is_403_and_bad_part_is_422(env):
    db, _, client = env
    ids = seed_lessons(db, 2)
    assert client.post(f"/api/learning/lessons/{ids[1]}/progress", json={"part": "vocab"}).status_code == 403
    assert db.rows("lesson_progress") == []
    assert client.post(f"/api/learning/lessons/{ids[0]}/progress", json={"part": "practice"}).status_code == 422


def test_endpoints_require_login():
    app.dependency_overrides.clear()
    client = TestClient(app)
    assert client.get("/api/learning/my-roadmap").status_code == 401
    assert client.get("/api/learning/lessons/00000000-0000-0000-0000-000000000000").status_code == 401
