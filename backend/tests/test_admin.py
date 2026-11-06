"""Test đợt quản trị: người dùng (UC28), thống kê (UC31), giám sát và cấu hình AI (UC29), thiết kế lộ trình (UC27)."""
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from app.core import security
from app.core.security import CurrentUser, get_current_user
from app.main import app
from app.modules.admin_ai import service as ai_admin
from app.modules.admin_content import roadmap
from app.modules.admin_users import service as users
from app.modules.ai import config as ai_config
from app.modules.ai import kaiwa, pronunciation
from app.modules.progress.activity import today_vn
from tests.fake_supabase import FakeSupabase

SUPER, SYS, LEARNER, EDITOR = (f"{c * 8}-0000-4000-8000-000000000000" for c in "abcd")


class Admin:
    """Client giả: bảng dữ liệu + auth.admin (ban, liệt kê người dùng)."""

    def __init__(self, db):
        self.db, self.bans = db, {}
        emails = {SUPER: "sa@ekigo.vn", SYS: "sys@ekigo.vn", LEARNER: "hv@gmail.com", EDITOR: "bt@ekigo.vn"}
        self.auth = SimpleNamespace(
            admin=SimpleNamespace(
                list_users=lambda page=1, per_page=50: [SimpleNamespace(id=k, email=v, last_sign_in_at=None) for k, v in emails.items()],
                update_user_by_id=lambda uid, attrs: self.bans.__setitem__(uid, attrs.get("ban_duration")),
            ),
            get_user=lambda token: SimpleNamespace(user=SimpleNamespace(id=token.removeprefix("at-"), email="x@y.z")),
        )

    def table(self, name):
        return self.db.table(name)


def _now(days=0):
    return (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()


@pytest.fixture
def ctx(monkeypatch):
    db = FakeSupabase()
    db.tables["profiles"] = [
        {"id": SUPER, "display_name": "Super", "role": "superadmin", "is_locked": False, "created_at": _now(40)},
        {"id": SYS, "display_name": "Quản trị", "role": "sysadmin", "is_locked": False, "created_at": _now(30)},
        {"id": LEARNER, "display_name": "Học viên Minh", "role": "learner", "is_locked": False, "created_at": _now(10)},
        {"id": EDITOR, "display_name": "Biên tập", "role": "editor", "is_locked": False, "created_at": _now(2)},
    ]
    client = Admin(db)
    for mod in (users, ai_admin, roadmap, kaiwa, pronunciation, security):
        monkeypatch.setattr(mod, "get_admin_client", lambda: client)
    ai_config.forget()
    who = {"user": CurrentUser(id=SUPER, email="sa@ekigo.vn", role="superadmin")}
    app.dependency_overrides[get_current_user] = lambda: who["user"]
    yield TestClient(app), db, client, who
    app.dependency_overrides.clear()
    ai_config.forget()


# ---------------------------------------------------------------- UC28
def test_list_search_and_detail(ctx):
    c, *_ = ctx
    r = c.get("/api/admin/users", params={"q": "minh"}).json()
    assert r["total"] == 1 and r["items"][0]["email"] == "hv@gmail.com" and r["counts"]["all"] == 4
    assert c.get("/api/admin/users", params={"role": "editor"}).json()["items"][0]["id"] == EDITOR
    d = c.get(f"/api/admin/users/{LEARNER}").json()
    assert d["stats"]["lessons_completed"] == 0 and d["role_name"] == "Học viên"
    assert c.get("/api/admin/users/khong-co").status_code == 404


def test_lock_blocks_current_token_and_unlock(ctx):
    c, db, client, who = ctx
    assert c.put(f"/api/admin/users/{LEARNER}/lock", json={"locked": True}).status_code == 422  # thiếu lý do
    r = c.put(f"/api/admin/users/{LEARNER}/lock", json={"locked": True, "reason": "Spam báo lỗi nhiều lần"}).json()
    assert r["status"] == "locked" and client.bans[LEARNER] == users.BAN_FOREVER
    assert r["history"][0]["action"] == "lock" and r["history"][0]["detail"]["reason"].startswith("Spam")
    # token học viên đang dùng bị chặn ngay
    app.dependency_overrides.clear()
    assert c.get("/api/profile/me", headers={"Authorization": f"Bearer at-{LEARNER}"}).status_code == 403
    app.dependency_overrides[get_current_user] = lambda: who["user"]
    r = c.put(f"/api/admin/users/{LEARNER}/lock", json={"locked": False}).json()
    assert r["status"] == "active" and client.bans[LEARNER] == "none"


def test_permissions(ctx):
    c, db, _, who = ctx
    assert c.put(f"/api/admin/users/{SUPER}/lock", json={"locked": True, "reason": "tự khoá mình"}).status_code == 409
    who["user"] = CurrentUser(id=SYS, email="sys@ekigo.vn", role="sysadmin")
    assert c.put(f"/api/admin/users/{EDITOR}/lock", json={"locked": True, "reason": "thử khoá admin"}).status_code == 403
    assert c.put(f"/api/admin/users/{LEARNER}/role", json={"role": "editor"}).status_code == 403
    who["user"] = CurrentUser(id=EDITOR, email="bt@ekigo.vn", role="editor")
    assert c.get("/api/admin/users").status_code == 403


def test_role_change_and_last_superadmin(ctx):
    c, db, _, who = ctx
    assert c.put(f"/api/admin/users/{LEARNER}/role", json={"role": "moderator"}).json()["role"] == "moderator"
    c.put(f"/api/admin/users/{SYS}/role", json={"role": "superadmin"})
    who["user"] = CurrentUser(id=SYS, email="sys@ekigo.vn", role="superadmin")
    assert c.put(f"/api/admin/users/{SUPER}/role", json={"role": "learner"}).status_code == 200
    assert {p["id"]: p["role"] for p in db.tables["profiles"]}[SUPER] == "learner"
    assert c.get(f"/api/admin/users/{SUPER}").json()["history"][0]["detail"] == {"from": "superadmin", "to": "learner"}


# ---------------------------------------------------------------- UC31
def test_stats_and_csv(ctx):
    c, db, *_ = ctx
    today = today_vn()
    db.tables["study_days"] = [
        {"user_id": LEARNER, "day": today.isoformat(), "minutes": 25, "lessons": 1, "reviews": 10},
        {"user_id": LEARNER, "day": (today - timedelta(days=1)).isoformat(), "minutes": 15, "lessons": 0, "reviews": 5},
        {"user_id": SUPER, "day": (today - timedelta(days=3)).isoformat(), "minutes": 10, "lessons": 0, "reviews": 0},
    ]
    db.tables["lesson_progress"] = [{"user_id": LEARNER, "lesson_id": "l1", "completed_at": _now()}]
    db.tables["quiz_attempts"] = [
        {"user_id": LEARNER, "kind": "lesson", "lesson_id": "l1", "passed": i > 1, "correct_ratio": 0.5 + i * 0.1, "started_at": _now(), "finished_at": _now()}
        for i in range(4)
    ]
    db.tables["lessons"] = [{"id": "l1", "code": "N5_L01", "title": "Chào hỏi", "status": "published"}]
    s = c.get("/api/admin/users/stats", params={"days": 30}).json()
    t = s["totals"]
    assert t["users"] == 4 and t["dau"] == 1 and t["wau"] == 2 and t["lessons_completed"] == 1 and t["quiz_attempts"] == 4
    assert s["hard_lessons"][0]["pass_rate"] == 0.5 and len(s["daily"]) == 30
    assert s["daily"][-1]["active_users"] == 1 and s["daily"][-1]["minutes"] == 25
    csv = c.get("/api/admin/users/stats", params={"days": 7, "format": "csv"})
    assert csv.headers["content-type"].startswith("text/csv") and "Học viên hoạt động" in csv.text


# ---------------------------------------------------------------- UC29
def test_ai_overview_and_config_applies(ctx):
    c, db, _, who = ctx
    db.tables["ai_logs"] = [
        {"user_id": LEARNER, "feature": "kaiwa", "status": s, "latency_ms": 900 + i * 100, "created_at": _now()}
        for i, s in enumerate(["ok"] * 8 + ["error"] * 3 + ["blocked"])
    ]
    o = c.get("/api/admin/ai/overview", params={"days": 7}).json()
    k = next(f for f in o["features"] if f["feature"] == "kaiwa")
    assert k["calls"] == 12 and k["error_rate"] == round(4 / 12, 3) and k["p50_ms"] == 1300
    assert any(a["level"] == "err" for a in o["alerts"])
    assert {x["feature"] for x in o["configs"]} >= {"explain", "kaiwa", "pronunciation", "kanji", "grammar", "plan", "practice", "content_assist"}

    r = c.put("/api/admin/ai/configs/kaiwa", json={"enabled": True, "daily_limit": 1, "note": "Giảm tải dịp thi"}).json()
    assert r["version"] == 1 and r["daily_limit"] == 1
    c.put("/api/admin/ai/configs/pronunciation", json={"enabled": False, "daily_limit": 50})
    who["user"] = CurrentUser(id=LEARNER, email="hv@gmail.com", role="learner")
    assert c.get("/api/ai/kaiwa/scenarios").json()["sessions_left"] == 1
    assert c.post("/api/ai/pronunciation/score", json={"item_id": "c1", "alternatives": ["私は学生です"]}).status_code == 503
    assert c.get("/api/admin/ai/overview").status_code == 403


# ---------------------------------------------------------------- UC27
def _roadmap(db):
    db.tables["roadmaps"] = [{"id": "r1", "code": "ROADMAP_N5", "title": "N5", "level": "N5", "status": "draft", "version": 1}]
    db.tables["milestones"] = [
        {"id": "m1", "roadmap_id": "r1", "order_no": 1, "title": "Chặng 1", "pass_ratio": 0.8},
        {"id": "m2", "roadmap_id": "r1", "order_no": 2, "title": "Chặng 2", "pass_ratio": 0.8},
    ]
    db.tables["lessons"] = [
        {"id": f"l{i}", "code": f"N5_L0{i}", "title": f"Bài {i}", "level": "N5", "status": "published" if i < 3 else "draft",
         "milestone_id": "m1" if i < 4 else None, "order_no": i}
        for i in range(1, 8)
    ] + [{"id": "n4", "code": "N4_L01", "title": "Bài N4", "level": "N4", "status": "draft", "milestone_id": None}]


def test_roadmap_builder(ctx):
    c, db, *_ = ctx
    _roadmap(db)
    data = c.get("/api/admin/content/roadmaps").json()
    assert [len(m["lessons"]) for m in data["roadmaps"][0]["milestones"]] == [3, 0] and len(data["unassigned"]) == 5
    # đổi thứ tự chặng, chuyển bài, bỏ l3 ra ngoài
    out = c.put("/api/admin/content/roadmaps/r1/layout", json={"milestones": [{"id": "m2", "lesson_ids": ["l2", "l4"]}, {"id": "m1", "lesson_ids": ["l1"]}]}).json()
    ms = out["roadmaps"][0]["milestones"]
    assert ms[0]["id"] == "m2" and [x["id"] for x in ms[0]["lessons"]] == ["l2", "l4"] and any(x["id"] == "l3" for x in out["unassigned"])
    too_many = {"milestones": [{"id": "m1", "lesson_ids": ["l1", "l2", "l3", "l4", "l5", "l6"]}, {"id": "m2", "lesson_ids": []}]}
    assert "BR08" in c.put("/api/admin/content/roadmaps/r1/layout", json=too_many).json()["detail"]
    wrong = {"milestones": [{"id": "m1", "lesson_ids": ["n4"]}, {"id": "m2", "lesson_ids": []}]}
    assert c.put("/api/admin/content/roadmaps/r1/layout", json=wrong).status_code == 422
    assert c.post("/api/admin/content/roadmaps/r1/milestones", json={"title": "Chặng 3", "pass_ratio": 0.5}).status_code == 422
    m3 = c.post("/api/admin/content/roadmaps/r1/milestones", json={"title": "Chặng 3", "pass_ratio": 0.7}).json()
    assert m3["order_no"] == 3
    assert c.delete("/api/admin/content/milestones/m2").status_code == 409
    assert c.delete(f"/api/admin/content/milestones/{m3['id']}").json()["ok"]
    assert c.post("/api/admin/content/roadmaps/r1/publish").json()["status"] == "published"
    new = c.post("/api/admin/content/roadmaps", json={"code": "roadmap_n5_nhanh", "title": "N5 cấp tốc", "level": "N5"}).json()
    assert new["code"] == "ROADMAP_N5_NHANH" and new["status"] == "draft"
    assert c.post(f"/api/admin/content/roadmaps/{new['id']}/publish").status_code == 409
