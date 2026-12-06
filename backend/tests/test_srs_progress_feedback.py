"""Test UC22 (ôn tập ngắt quãng), UC14 (tiến độ, chuỗi ngày BR20), UC15/UC30 (báo lỗi)."""
import uuid
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from app.core.security import CurrentUser, get_current_user
from app.main import app
from app.modules.feedback import service as feedback_service
from app.modules.learning import service as learning_service
from app.modules.progress import activity
from app.modules.progress import service as progress_service
from app.modules.quiz import service as quiz_service
from app.modules.srs import service as srs
from tests.fake_supabase import FakeSupabase
from tests.test_learning_quiz_ai import _seed

LEARNER = CurrentUser(id="u1", email="hv@test.vn", role="learner")
MOD = CurrentUser(id="m1", email="kd@test.vn", role="moderator")


@pytest.fixture
def ctx(monkeypatch):
    db = FakeSupabase()
    ids = _seed(db)
    # id dạng uuid như database thật
    for table in ("vocabulary", "kanji", "grammar_points"):
        for r in db.tables[table]:
            r["id"] = str(uuid.uuid4())
    db.tables["profiles"] = [{"id": "u1", "role": "learner", "daily_minutes": 30, "streak_count": 0}]
    for mod in (learning_service, quiz_service, srs, activity, progress_service, feedback_service):
        monkeypatch.setattr(mod, "get_admin_client", lambda: db)
    progress_service._last_ping.clear()
    app.dependency_overrides[get_current_user] = lambda: LEARNER
    yield TestClient(app), db, ids
    app.dependency_overrides.clear()


# ---------------------------------------------------------------- lịch ôn
def test_schedule_fallback_then_grows():
    now = datetime(2026, 11, 1, tzinfo=timezone.utc)
    item, intervals = {}, []
    for _ in range(6):
        item = {**item, **srs.schedule(item, "good", now)}
        intervals.append(item["stability"])
        now += timedelta(days=item["stability"])
    assert intervals[:5] == [1, 3, 7, 14, 30]  # lịch dự phòng BR19
    assert intervals[5] > 30
    again = srs.schedule(item, "again", now)
    assert again["lapses"] == 1 and again["stability"] < item["stability"]
    assert datetime.fromisoformat(again["due_at"]) - now == timedelta(minutes=srs.RELEARN_MINUTES)


def test_easy_jumps_ahead_and_hard_holds():
    now = datetime(2026, 11, 1, tzinfo=timezone.utc)
    assert srs.schedule({}, "easy", now)["stability"] == 3
    assert srs.schedule({"reps": 2, "stability": 3}, "hard", now)["stability"] == 3


def test_learning_part_enrolls_cards_due_tomorrow(ctx):
    client, db, ids = ctx
    client.post(f"/api/learning/lessons/{ids['l1']}/progress", json={"part": "vocab"})
    client.post(f"/api/learning/lessons/{ids['l1']}/progress", json={"part": "vocab"})  # bấm lại không nhân đôi
    items = db.tables["srs_items"]
    assert len(items) == len(db.tables["vocabulary"])
    assert client.get("/api/srs/today").json()["summary"]["due"] == 0  # thẻ mới ôn từ ngày mai

    # giả lập đã sang ngày hôm sau
    for it in items:
        it["due_at"] = (datetime.now(timezone.utc) - timedelta(minutes=1)).isoformat()
    today = client.get("/api/srs/today").json()
    assert today["summary"]["due"] == len(items) and today["cards"][0]["front"]["jp"]

    session = str(uuid.uuid4())
    card = today["cards"][0]
    r = client.post("/api/srs/review", json={"item_type": card["item_type"], "item_id": card["item_id"], "session_id": session, "rating": "good"})
    assert r.status_code == 200 and r.json()["interval_days"] == 1
    fin = client.post("/api/srs/finish", json={"reviewed": 1}).json()
    assert fin["streak"] == 1  # BR20: 1 phiên Smart Review


def test_mistake_question_resolved_after_two_sessions(ctx):
    client, db, ids = ctx
    q = db.tables["questions"][0]
    db.tables["mistake_items"] = [{"user_id": "u1", "question_id": q["id"], "wrong_count": 2, "correct_streak": 0, "resolved_at": None, "last_session_id": None}]
    cards = client.get("/api/srs/today").json()["cards"]
    assert any(c["item_type"] == "question" for c in cards)
    s1, s2 = str(uuid.uuid4()), str(uuid.uuid4())
    body = {"item_type": "question", "item_id": q["id"], "chosen_key": q["correct_key"]}
    first = client.post("/api/srs/review", json={**body, "session_id": s1}).json()
    again_same = client.post("/api/srs/review", json={**body, "session_id": s1}).json()
    assert first["correct_streak"] == again_same["correct_streak"] == 1  # cùng phiên không tính 2 lần
    second = client.post("/api/srs/review", json={**body, "session_id": s2}).json()
    assert second["resolved"] is True


# ---------------------------------------------------------------- chuỗi ngày học, tiến độ
def test_streak_rules(ctx):
    _, db, _ = ctx
    today = activity.today_vn()
    db.tables["profiles"][0].update({"streak_count": 4, "streak_date": (today - timedelta(days=1)).isoformat()})
    activity.record("u1", minutes=9)
    assert db.tables["profiles"][0]["streak_count"] == 4  # chưa đủ 10 phút
    activity.record("u1", minutes=1)
    assert db.tables["profiles"][0]["streak_count"] == 5
    activity.record("u1", lessons=1)
    assert db.tables["profiles"][0]["streak_count"] == 5  # mỗi ngày chỉ tăng một lần
    p = {"streak_count": 7, "streak_date": (today - timedelta(days=2)).isoformat()}
    assert activity.current_streak(p, today) == 0  # bỏ một ngày thì về 0


def test_overview_and_ping(ctx):
    client, *_ = ctx
    assert client.post("/api/progress/ping").json()["counted"] is True
    assert client.post("/api/progress/ping").json()["counted"] is False  # chống gửi dồn
    o = client.get("/api/progress/overview").json()
    assert o["time"]["today"] == 1
    assert o["roadmap"]["lessons_total"] == 2 and o["roadmap"]["percent"] == 0
    assert {"vocabulary", "kanji", "grammar"} <= set(o["srs"])


# ---------------------------------------------------------------- báo lỗi
def test_feedback_rules_and_merge(ctx):
    client, db, _ = ctx
    q = db.tables["questions"][0]["id"]
    short = client.post("/api/feedback", json={"entity_type": "question", "entity_id": q, "issue_type": "wrong_answer", "description": "sai"})
    assert short.status_code == 422
    body = {"entity_type": "question", "entity_id": q, "issue_type": "wrong_answer", "description": "Đáp án B mới đúng chứ?"}
    first = client.post("/api/feedback", json=body).json()
    second = client.post("/api/feedback", json=body).json()
    assert second["merged"] is True and second["id"] == first["id"]
    t = db.tables["feedback_tickets"][0]
    assert t["report_count"] == 2 and t["severity"] == "critical"


def test_feedback_daily_limit(ctx):
    client, *_ = ctx
    for i in range(20):
        assert client.post("/api/feedback", json={"issue_type": "other", "description": f"Góp ý số {i} cho trang web"}).status_code == 201
    assert client.post("/api/feedback", json={"issue_type": "other", "description": "Góp ý thứ hai mươi mốt"}).status_code == 429


def test_moderator_handles_and_hides_content(ctx):
    client, db, _ = ctx
    q = db.tables["questions"][0]["id"]
    tid = client.post("/api/feedback", json={"entity_type": "question", "entity_id": q, "issue_type": "wrong_answer", "description": "Đáp án đúng phải là C"}).json()["id"]
    assert client.get("/api/admin/feedback").status_code == 403  # học viên không vào được
    app.dependency_overrides[get_current_user] = lambda: MOD
    queue = client.get("/api/admin/feedback").json()
    assert queue[0]["entity_title"] and queue[0]["due_at"]
    no_reply = client.put(f"/api/admin/feedback/{tid}", json={"status": "fixed"})
    assert no_reply.status_code == 422
    r = client.put(f"/api/admin/feedback/{tid}", json={"status": "fixed", "response": "Đã sửa đáp án, cảm ơn bạn", "hide_content": True}).json()
    assert r["status"] == "fixed" and r["content_hidden"] is True
    assert db.tables["questions"][0]["status"] == "hidden"
    app.dependency_overrides[get_current_user] = lambda: LEARNER
    assert client.get("/api/feedback/mine").json()[0]["response"] == "Đã sửa đáp án, cảm ơn bạn"


def test_today_reports_whole_mistake_notebook(ctx):
    # Mỗi phiên chỉ lấy tối đa max(3, size // 5) câu lỗi sai (30 phút/ngày -> 12 câu) nhưng phải báo đủ cả sổ tay,
    # để số trên trang khớp huy hiệu menu (/srs/due đếm cả sổ tay)
    client, db, _ = ctx
    base = db.tables["questions"][0]
    extra = [{**base, "id": str(uuid.uuid4()), "code": f"Q_X{i:02d}"} for i in range(16)]
    db.tables["questions"] += extra
    db.tables["mistake_items"] = [
        {"user_id": "u1", "question_id": q["id"], "wrong_count": 1, "correct_streak": 0, "resolved_at": None} for q in extra
    ]
    s = client.get("/api/srs/today").json()["summary"]
    assert s["mistakes"] == 12 and s["mistakes_total"] == 16
    assert client.get("/api/srs/due").json()["mistakes"] == 16
    assert client.get("/api/srs/today?extra=true").json()["summary"]["mistakes_total"] == 0


def test_streak_preview_matches_finish(ctx):
    # Màn kết quả hiện ngay chuỗi dự đoán từ /srs/today; phải trùng số /srs/finish trả về sau khi lưu
    from datetime import date as _date

    client, db, _ = ctx
    today = activity.today_vn()
    cases = [
        (None, 0, 0, 1, 1),                                  # chưa từng học -> 1
        (today - timedelta(days=1), 4, 7, 5, 7),             # học hôm qua -> +1
        (today - timedelta(days=3), 4, 7, 1, 7),             # nghỉ quá 1 ngày -> về 1
        (today, 5, 5, 5, 5),                                 # hôm nay đã tính -> giữ nguyên
        (today - timedelta(days=1), 7, 7, 8, 8),             # vượt kỷ lục cũ
    ]
    for last, count, longest, want, want_longest in cases:
        db.tables["profiles"] = [{"id": "u1", "role": "learner", "daily_minutes": 30, "streak_count": count,
                                  "streak_date": last.isoformat() if isinstance(last, _date) else None, "longest_streak": longest}]
        db.tables["study_days"] = []
        preview = client.get("/api/srs/today").json()["streak_preview"]
        assert preview == {"streak": want, "longest_streak": want_longest}, (last, count)
        done = client.post("/api/srs/finish", json={"reviewed": 3}).json()
        assert done == preview


def test_mistake_card_answer_matches_server_grading(ctx):
    # Thẻ sổ tay gửi kèm đáp án để trang ôn hiện kết quả ngay. Trình duyệt dự đoán:
    # đúng -> chuỗi + 1, đủ RESOLVE_STREAK thì gỡ; sai -> chuỗi 0. Phải trùng kết quả server chấm ở /srs/review.
    from app.modules.quiz.service import RESOLVE_STREAK

    client, db, _ = ctx
    qs = db.tables["questions"][:4]
    db.tables["mistake_items"] = [
        {"user_id": "u1", "question_id": q["id"], "wrong_count": 1 + i, "correct_streak": i % 2, "resolved_at": None, "last_session_id": None}
        for i, q in enumerate(qs)
    ]
    cards = [c for c in client.get("/api/srs/today").json()["cards"] if c["item_type"] == "question"]
    assert len(cards) == 4
    session = str(uuid.uuid4())
    for i, card in enumerate(cards):
        q = next(x for x in qs if x["id"] == card["item_id"])
        a = card["answer"]
        assert a["correct_key"] == q["correct_key"] and a["explanation"] == q["explanation"]
        assert {o["key"]: o.get("explain") for o in a["options"]} == {o["key"]: o.get("explain") for o in q["options"]}
        assert "correct_key" not in card["front"] and all("explain" not in o for o in card["front"]["options"])
        wrong = next(o["key"] for o in a["options"] if o["key"] != a["correct_key"])
        key = a["correct_key"] if i < 3 else wrong
        ok = key == a["correct_key"]
        streak = card["correct_streak"] + 1 if ok else 0
        predicted = {"is_correct": ok, "correct_streak": streak, "resolved": ok and streak >= RESOLVE_STREAK}
        r = client.post("/api/srs/review", json={"item_type": "question", "item_id": card["item_id"], "session_id": session, "chosen_key": key}).json()
        assert {k: r[k] for k in predicted} == predicted, (i, card["correct_streak"], key)
        assert r["correct_key"] == a["correct_key"] and r["explanation"] == a["explanation"]
