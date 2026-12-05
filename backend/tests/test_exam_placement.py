"""Test UC02 (test cho khách), UC16 (test đầu vào thích ứng), UC13 (thi thử), UC11 (luyện Nghe - Đọc)."""
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from app.core.security import CurrentUser, get_current_user
from app.main import app
from app.modules.exam import bank as bank_mod
from app.modules.exam import service as exam_service
from app.modules.guest_test import service as guest_service
from app.modules.learning import service as learning_service
from app.modules.quiz import service as quiz_service
from scripts import import_seed
from tests.fake_supabase import FakeSupabase

LEARNER = CurrentUser(id="u1", email="hv@test.vn", role="learner")
MOCK = {
    "id": "e5e5e5e5-0000-4000-8000-000000000001",
    "level": "N5",
    "title": "Thi thử N5",
    "duration_min": 40,
    "pass_score": 80,
    "status": "published",
    "sections": [
        {"key": "vocabulary", "title": "Từ vựng", "skills": ["vocabulary"], "count": 12},
        {"key": "kanji", "title": "Chữ Hán", "skills": ["kanji"], "count": 8},
        {"key": "grammar", "title": "Ngữ pháp - Đọc hiểu", "skills": ["grammar", "reading"], "count": 15},
    ],
}


@pytest.fixture
def ctx(monkeypatch):
    db = FakeSupabase()
    state: dict = {}
    for _, data in import_seed.load_files(import_seed.level_files("N5")):
        import_seed.import_one(db, data, state)
    db.tables["mock_exams"] = [dict(MOCK)]
    for mod in (exam_service, guest_service, learning_service, quiz_service):
        monkeypatch.setattr(mod, "get_admin_client", lambda: db)
    app.dependency_overrides[get_current_user] = lambda: LEARNER
    yield TestClient(app), db
    app.dependency_overrides.clear()


def _key(db, qid, right=True):
    q = next(q for q in db.tables["questions"] if q["id"] == qid)
    return q["correct_key"] if right else next(o["key"] for o in q["options"] if o["key"] != q["correct_key"])


def _run(client, db, base, body, right):
    view = client.post(f"{base}/start", json=body).json()
    aid = view["attempt_id"]
    while not view["finished"]:
        assert "correct_key" not in view["question"]  # không lộ đáp án
        qid = view["question"]["id"]
        view = client.post(f"{base}/{aid}/answer", json={**body, "question_id": qid, "chosen_key": _key(db, qid, right)}).json()
    return aid, view


# ---------------------------------------------------------------- khách
def test_guest_test_20_questions_and_device_limit(ctx):
    client, db = ctx
    body = {"device_id": "thiet-bi-123456"}
    aid, view = _run(client, db, "/api/guest-test", body, right=True)
    r = view["result"]
    assert r["total"] == 20 and r["correct"] == 20 and r["mastered_lessons"] >= 15
    assert r["review"][0]["correct_key"]
    # lượt khác thiết bị không xem được
    assert client.get(f"/api/guest-test/{aid}?device_id=thiet-bi-khac-999").status_code == 404
    _run(client, db, "/api/guest-test", body, right=False)
    _run(client, db, "/api/guest-test", body, right=False)
    assert client.post("/api/guest-test/start", json=body).status_code == 429


# ---------------------------------------------------------------- test đầu vào
def test_placement_beginner(ctx):
    client, db = ctx
    aid, view = _run(client, db, "/api/placement", {}, right=False)
    r = view["result"]
    assert r["mastered_lessons"] == 0 and r["band"] == "Mới bắt đầu"
    assert r["start_lesson"]["code"] == "N5_L01"
    assert 20 <= r["total"] <= 30


def test_placement_strong_then_apply_unlocks(ctx):
    client, db = ctx
    aid, view = _run(client, db, "/api/placement", {}, right=True)
    m = view["result"]["mastered_lessons"]
    assert m >= 15 and view["result"]["reasons"]
    # chưa đồng ý thì lộ trình không đổi (FR-24)
    rm = client.get("/api/learning/my-roadmap").json()
    assert sum(l["is_unlocked"] for ms in rm["milestones"] for l in ms["lessons"]) == 1
    client.post(f"/api/placement/{aid}/apply")
    rm = client.get("/api/learning/my-roadmap").json()
    lessons = [l for ms in rm["milestones"] for l in ms["lessons"]]
    assert sum(l["is_completed"] for l in lessons) == m
    assert m == len(lessons) or lessons[m]["is_unlocked"]


def test_placement_resumes_within_24h(ctx):
    client, _ = ctx
    a = client.post("/api/placement/start").json()
    b = client.post("/api/placement/start").json()
    assert a["attempt_id"] == b["attempt_id"] and a["question"]["id"] == b["question"]["id"]


# ---------------------------------------------------------------- thi thử
def test_mock_exam_flow(ctx):
    client, db = ctx
    lst = client.get("/api/exam/mock").json()
    assert lst[0]["questions"] == 35
    view = client.post(f"/api/exam/mock/{MOCK['id']}/start").json()
    qs = [q for s in view["sections"] for q in s["questions"]]
    assert len(qs) == 35 and len({q["id"] for q in qs}) == 35 and "correct_key" not in qs[0]
    aid = view["attempt_id"]
    # trả lời đúng 30 câu, lưu từng câu
    for q in qs[:30]:
        assert client.put(f"/api/exam/attempts/{aid}/answer", json={"question_id": q["id"], "chosen_key": _key(db, q["id"])}).status_code == 200
    client.put(f"/api/exam/attempts/{aid}/answer", json={"question_id": qs[30]["id"], "chosen_key": _key(db, qs[30]["id"], False), "flagged": True})
    # tải lại trang: vẫn thấy đáp án đã lưu, bắt đầu lại thì làm tiếp bài cũ
    again = client.post(f"/api/exam/mock/{MOCK['id']}/start").json()
    assert again["attempt_id"] == aid and len(again["answers"]) == 31 and again["flags"] == [qs[30]["id"]]

    done = client.post(f"/api/exam/attempts/{aid}/submit").json()
    s = done["score"]
    assert s["total"] == round(180 * 30 / 35) and s["passed"] is True
    assert done["sections"][0]["questions"][0]["correct_key"]
    assert len([m for m in db.tables["mistake_items"] if m["resolved_at"] is None]) == 5  # FR-17
    assert client.put(f"/api/exam/attempts/{aid}/answer", json={"question_id": qs[0]["id"], "chosen_key": "A"}).status_code == 409


def test_mock_exam_second_attempt_updates_mistake_notebook(ctx):
    """Nộp bài ghi sổ tay lỗi sai song song: câu cũ được cập nhật, câu mới được thêm, không câu nào bị ghi trùng."""
    client, db = ctx
    # Lượt 1: nộp ngay, không trả lời câu nào nên cả 35 câu vào sổ tay
    aid1 = client.post(f"/api/exam/mock/{MOCK['id']}/start").json()["attempt_id"]
    client.post(f"/api/exam/attempts/{aid1}/submit")
    first = {m["question_id"] for m in db.tables["mistake_items"]}
    assert len(first) == 35

    # Lượt 2: câu chẵn trả lời đúng, câu lẻ trả lời sai
    view = client.post(f"/api/exam/mock/{MOCK['id']}/start").json()
    aid2 = view["attempt_id"]
    assert aid2 != aid1
    qs = [q["id"] for s in view["sections"] for q in s["questions"]]
    right = set(qs[::2])
    for q in qs:
        client.put(f"/api/exam/attempts/{aid2}/answer", json={"question_id": q, "chosen_key": _key(db, q, q in right)})
    assert client.post(f"/api/exam/attempts/{aid2}/submit").status_code == 200

    rows = {}
    for m in db.tables["mistake_items"]:
        assert m["question_id"] not in rows, "một câu bị ghi hai dòng"
        rows[m["question_id"]] = m
    for q in qs:
        if q in right:
            if q in first:  # đúng ở lượt khác: tăng chuỗi đúng, giữ số lần sai
                assert rows[q]["correct_streak"] == 1 and rows[q]["wrong_count"] == 1
            else:  # đúng ngay lần đầu gặp: không vào sổ tay
                assert q not in rows
        elif q in first:  # sai lại: tăng số lần sai, chuỗi đúng về 0
            assert rows[q]["wrong_count"] == 2 and rows[q]["correct_streak"] == 0
        else:  # sai lần đầu: thêm mới
            assert rows[q]["last_session_id"] == aid2


def test_mock_exam_auto_submit_when_time_up(ctx):
    client, db = ctx
    aid = client.post(f"/api/exam/mock/{MOCK['id']}/start").json()["attempt_id"]
    row = next(a for a in db.tables["quiz_attempts"] if a["id"] == aid)
    row["deadline_at"] = (datetime.now(timezone.utc) - timedelta(seconds=30)).isoformat()
    view = client.get(f"/api/exam/attempts/{aid}").json()
    assert view["finished"] and view["score"]["total"] == 0 and view["score"]["passed"] is False


def test_mock_exam_needs_enough_questions(ctx):
    client, db = ctx
    db.tables["mock_exams"][0]["sections"][0]["count"] = 999
    r = client.post(f"/api/exam/mock/{MOCK['id']}/start")
    assert r.status_code == 409 and "BR24" in r.json()["detail"]


# ---------------------------------------------------------------- nghe - đọc
def test_listening_reading_from_unlocked_lessons(ctx):
    client, db = ctx
    data = client.get("/api/exam/listening-reading?mode=reading&count=5").json()
    assert len(data["items"]) == 5 and all(len(i["options"]) == 4 and i["text"] for i in data["items"])
    l01 = {r["id"] for r in db.tables["vocabulary"] if r["lesson_id"] == next(l["id"] for l in db.tables["lessons"] if l["code"] == "N5_L01")}
    assert all(i["id"] in l01 for i in data["items"])  # chỉ dùng bài đã mở
    first = data["items"][0]
    correct = next(v["example_vi"] for v in db.tables["vocabulary"] if v["id"] == first["id"])
    res = client.post("/api/exam/listening-reading/check", json={"answers": [{"id": first["id"], "chosen_text": correct}]}).json()
    assert res["correct"] == 1 and res["results"][0]["script"]
