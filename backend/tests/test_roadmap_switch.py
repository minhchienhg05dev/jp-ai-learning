"""Đổi tuyến (N5 -> N4 ...): danh sách tuyến, điều kiện lên tuyến (xong 80% tuyến dưới), chuyển và quay lại,
ôn bài tuyến cũ, kế hoạch học lập lại."""
import pytest
from fastapi.testclient import TestClient

from app.core.security import CurrentUser, get_current_user
from app.main import app
from app.modules.ai import common, provider
from app.modules.ai import config as ai_config
from app.modules.learning import plan
from app.modules.learning import service as learning_service
from tests.fake_supabase import FakeSupabase
from tests.test_learning_quiz_ai import _seed

N4A = "44444444-4444-4444-8444-444444444401"
N4B = "44444444-4444-4444-8444-444444444402"


@pytest.fixture
def ctx(monkeypatch):
    db = FakeSupabase()
    ids = _seed(db)  # ROADMAP_N5 (r1): bài 1 mở, bài 2 khoá
    db.tables["roadmaps"] += [
        {"id": "r4", "code": "ROADMAP_N4", "title": "Lộ trình JLPT N4", "level": "N4", "status": "published"},
        {"id": "r3", "code": "ROADMAP_N3", "title": "Lộ trình JLPT N3", "level": "N3", "status": "published"},  # chưa có bài
    ]
    db.tables["milestones"].append({"id": "m4", "roadmap_id": "r4", "order_no": 1, "title": "Chặng 1", "pass_ratio": 0.8})
    db.tables["lessons"] += [
        {"id": N4A, "code": "N4_L01", "milestone_id": "m4", "order_no": 1, "title": "Bài 1", "level": "N4", "status": "published"},
        {"id": N4B, "code": "N4_L02", "milestone_id": "m4", "order_no": 2, "title": "Bài 2", "level": "N4", "status": "published"},
    ]
    db.tables["profiles"] = [{"id": "u1", "role": "learner", "daily_minutes": 30, "jlpt_goal": "N4", "exam_date": None, "created_at": "2026-01-01T00:00:00+00:00"}]
    for mod in (learning_service, plan, common):
        monkeypatch.setattr(mod, "get_admin_client", lambda: db)
    monkeypatch.setattr(provider.settings, "ai_provider", "")
    ai_config.forget()
    app.dependency_overrides[get_current_user] = lambda: CurrentUser(id="u1", email="hv@test.vn", role="learner")
    yield TestClient(app), db, ids
    app.dependency_overrides.clear()
    ai_config.forget()


def _mine(db):
    return [r for r in db.tables.get("user_roadmaps", []) if r["user_id"] == "u1"]


def _done(db, *lesson_ids):
    db.tables["lesson_progress"] = [
        {"user_id": "u1", "lesson_id": i, "completed_at": "2026-11-01T00:00:00+00:00"} for i in lesson_ids
    ]


def test_list_roadmaps_default_n5(ctx):
    c, _, _ = ctx
    lines = c.get("/api/learning/roadmaps").json()
    assert [r["code"] for r in lines] == ["ROADMAP_N5", "ROADMAP_N4", "ROADMAP_N3"]
    n5, n4, n3 = lines
    assert n5["is_active"] and n5["joined"] and n5["lesson_count"] == 2 and n5["done_count"] == 0 and not n5["is_completed"]
    assert not n4["is_active"] and not n4["joined"] and n4["lesson_count"] == 2
    assert n3["lesson_count"] == 0 and not n3["is_completed"]
    # N5 là tuyến thấp nhất: không cần điều kiện; N4 cần xong 80% của 2 ga N5 (= 2 ga); N3 chưa có bài
    assert n5["can_start"] and n5["need"] is None
    assert not n4["can_start"] and n4["need"] == {"level": "N5", "code": "ROADMAP_N5", "required": 2, "done": 0, "total": 2}
    assert not n3["can_start"]


def test_switch_to_n4_keeps_old_lessons_and_back(ctx):
    c, db, ids = ctx
    assert c.get("/api/learning/my-roadmap").json()["code"] == "ROADMAP_N5"
    _done(db, ids["l1"], ids["l2"])  # xong tuyến N5 (đủ điều kiện lên N4)

    r = c.post("/api/learning/roadmaps/ROADMAP_N4/start")
    assert r.status_code == 200 and r.json()["code"] == "ROADMAP_N4"
    assert [l["is_unlocked"] for l in r.json()["milestones"][0]["lessons"]] == [True, False]
    assert c.get("/api/learning/my-roadmap").json()["code"] == "ROADMAP_N4"
    rows = _mine(db)
    assert len(rows) == 2 and [x["roadmap_id"] for x in rows if x["is_active"]] == ["r4"]

    # bài N4: bài 1 mở, bài 2 khoá
    assert c.get(f"/api/learning/lessons/{N4A}").status_code == 200
    assert c.get(f"/api/learning/lessons/{N4B}").status_code == 403
    # bài tuyến N5 đã từng học vẫn mở được để ôn
    assert c.get(f"/api/learning/lessons/{ids['l1']}").status_code == 200
    assert c.get(f"/api/learning/lessons/{ids['l2']}").status_code == 200

    lines = {x["code"]: x for x in c.get("/api/learning/roadmaps").json()}
    assert lines["ROADMAP_N4"]["is_active"] and lines["ROADMAP_N5"]["joined"] and not lines["ROADMAP_N5"]["is_active"]

    # quay lại N5 (mã viết thường vẫn được): dùng lại dòng cũ, không thêm dòng mới
    back = c.post("/api/learning/roadmaps/roadmap_n5/start")
    assert back.status_code == 200 and back.json()["code"] == "ROADMAP_N5"
    rows = _mine(db)
    assert len(rows) == 2 and [x["roadmap_id"] for x in rows if x["is_active"]] == ["r1"]
    # bấm lại tuyến đang học: không đổi gì
    assert c.post("/api/learning/roadmaps/ROADMAP_N5/start").status_code == 200
    assert len(_mine(db)) == 2


def test_lesson_of_never_joined_roadmap_is_hidden(ctx):
    c, _, _ = ctx
    c.get("/api/learning/my-roadmap")
    assert c.get(f"/api/learning/lessons/{N4A}").status_code == 404


def test_cannot_start_empty_or_unknown_roadmap(ctx):
    c, db, _ = ctx
    c.get("/api/learning/my-roadmap")
    r = c.post("/api/learning/roadmaps/ROADMAP_N3/start")
    assert r.status_code == 409 and "chưa có bài" in r.json()["detail"]
    assert c.post("/api/learning/roadmaps/ROADMAP_XX/start").status_code == 404
    assert [x["roadmap_id"] for x in _mine(db) if x["is_active"]] == ["r1"]  # vẫn ở N5


def test_completed_roadmap_flag(ctx):
    c, db, ids = ctx
    db.tables["lesson_progress"] = [
        {"user_id": "u1", "lesson_id": ids["l1"], "completed_at": "2026-11-01T00:00:00+00:00"},
        {"user_id": "u1", "lesson_id": ids["l2"], "completed_at": "2026-11-02T00:00:00+00:00"},
    ]
    n5 = c.get("/api/learning/roadmaps").json()[0]
    assert n5["done_count"] == 2 and n5["is_completed"]


def test_plan_rebuilt_after_switch(ctx):
    c, db, ids = ctx
    _done(db, ids["l1"], ids["l2"])
    p = c.get("/api/learning/plan").json()
    assert p["roadmap"]["code"] == "ROADMAP_N5"
    assert c.post("/api/learning/roadmaps/ROADMAP_N4/start").status_code == 200
    p2 = c.get("/api/learning/plan").json()  # chưa hết tuần nhưng đã đổi tuyến: lập lại ngay
    assert p2["roadmap"]["code"] == "ROADMAP_N4"
    assert p2["weeks"][0]["lessons"][0]["code"] == "N4_L01"
    assert p2["changes"][0].startswith("Bạn đã chuyển sang")


def test_gate_blocks_until_80_percent_of_lower_line(ctx):
    c, db, ids = ctx
    c.get("/api/learning/my-roadmap")
    r = c.post("/api/learning/roadmaps/ROADMAP_N4/start")
    assert r.status_code == 403 and "Cần xong ít nhất 2/2 ga tuyến N5" in r.json()["detail"] and "test đầu vào" in r.json()["detail"]
    _done(db, ids["l1"])  # 1/2 = 50%: chưa đủ
    assert c.post("/api/learning/roadmaps/ROADMAP_N4/start").status_code == 403
    assert [x["roadmap_id"] for x in _mine(db) if x["is_active"]] == ["r1"]  # bị chặn thì không đổi gì
    _done(db, ids["l1"], ids["l2"])  # 2/2: đủ
    assert c.post("/api/learning/roadmaps/ROADMAP_N4/start").json()["code"] == "ROADMAP_N4"


def test_back_down_and_rejoin_need_no_gate(ctx):
    """Quay về tuyến dưới luôn được; vào lại tuyến đã từng học cũng được dù tuyến dưới có thêm bài chưa học."""
    c, db, ids = ctx
    c.get("/api/learning/my-roadmap")
    _done(db, ids["l1"], ids["l2"])
    assert c.post("/api/learning/roadmaps/ROADMAP_N4/start").status_code == 200
    _done(db)  # ví dụ tuyến N5 vừa xuất bản thêm bài: tỉ lệ đã xong tụt xuống
    assert c.post("/api/learning/roadmaps/ROADMAP_N5/start").json()["code"] == "ROADMAP_N5"
    n4 = next(x for x in c.get("/api/learning/roadmaps").json() if x["code"] == "ROADMAP_N4")
    assert n4["joined"] and n4["can_start"] and n4["need"] is None
    assert c.post("/api/learning/roadmaps/ROADMAP_N4/start").json()["code"] == "ROADMAP_N4"


def test_old_line_lessons_keep_lock_rule(ctx):
    """Đang học N4, mở lại bài N5: bài N5 vẫn theo luật khoá tuần tự của tuyến N5."""
    c, db, ids = ctx
    db.tables["user_roadmaps"] = [
        {"id": "ur1", "user_id": "u1", "roadmap_id": "r1", "is_active": False},
        {"id": "ur4", "user_id": "u1", "roadmap_id": "r4", "is_active": True},
    ]
    assert c.get("/api/learning/my-roadmap").json()["code"] == "ROADMAP_N4"
    assert c.get(f"/api/learning/lessons/{ids['l1']}").status_code == 200
    assert c.get(f"/api/learning/lessons/{ids['l2']}").status_code == 403
