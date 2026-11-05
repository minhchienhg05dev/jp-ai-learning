"""Test dữ liệu bài học N5 (backend/db/seed) và script nạp, kể cả chế độ --review (nạp ở trạng thái Chờ duyệt)."""
import pytest

from app.core.security import CurrentUser
from app.modules.admin_content import service as admin_service
from app.modules.learning import service as learning_service
from scripts import import_seed
from tests.fake_supabase import FakeSupabase

FILES = import_seed.load_files([])
BY_NAME = dict(FILES)


def test_all_seed_files_valid():
    errors = [e for name, data in FILES for e in import_seed.validate(data, name)]
    assert errors == []
    assert len(FILES) >= 25


def test_lesson_codes_unique_and_five_per_milestone():
    codes = [d["lesson"]["code"] for _, d in FILES]
    assert len(codes) == len(set(codes))
    per_ms: dict[int, int] = {}
    for _, d in FILES:
        per_ms[d["milestone"]["order_no"]] = per_ms.get(d["milestone"]["order_no"], 0) + 1
    assert all(n <= 5 for n in per_ms.values())


def test_every_question_has_one_correct_answer_explained():
    for _, d in FILES:
        for q in d["questions"]:
            assert q["correct_key"] in {o["key"] for o in q["options"]}
            correct = next(o for o in q["options"] if o["key"] == q["correct_key"])
            assert correct["explain"].startswith("Đúng"), q["code"]


@pytest.fixture
def db(monkeypatch):
    fake = FakeSupabase()
    for mod in (learning_service, admin_service):
        monkeypatch.setattr(mod, "get_admin_client", lambda: fake)
    return fake


def test_review_mode_keeps_published_lesson_and_queues_new_ones(db):
    state: dict = {}
    import_seed.import_one(db, BY_NAME["n5_l01.json"], state)  # bài 1 đã xuất bản từ trước
    l01 = next(r for r in db.tables["lessons"] if r["code"] == "N5_L01")
    vocab_before = [v["id"] for v in db.tables["vocabulary"] if v["lesson_id"] == l01["id"]]

    for name, data in FILES:
        import_seed.import_one(db, data, state, review=True)

    lessons = {r["code"]: r for r in db.tables["lessons"]}
    assert lessons["N5_L01"]["status"] == "published"
    assert [v["id"] for v in db.tables["vocabulary"] if v["lesson_id"] == l01["id"]] == vocab_before
    assert all(r["status"] == "pending_review" for code, r in lessons.items() if code != "N5_L01")
    assert all(q["status"] == "pending_review" for q in db.tables["questions"] if q["lesson_id"] != l01["id"])
    assert len(db.tables["milestones"]) == 5

    # Học viên chỉ thấy bài đã xuất bản
    roadmap = learning_service.build_roadmap("u1")
    assert [l["code"] for m in roadmap["milestones"] for l in m["lessons"]] == ["N5_L01"]

    # Kiểm duyệt viên (không phải người soạn) duyệt rồi xuất bản bài 2 -> bài 2 hiện, còn khoá
    mod = CurrentUser(id="mod1", email="kd@test.vn", role="moderator")
    l02 = lessons["N5_L02"]["id"]
    admin_service.review(mod, "lesson", l02, "approve", None)
    admin_service.publish_lesson(l02)
    roadmap = learning_service.build_roadmap("u1")
    shown = [(l["code"], l["is_unlocked"]) for m in roadmap["milestones"] for l in m["lessons"]]
    assert shown == [("N5_L01", True), ("N5_L02", False)]
    assert all(q["status"] == "published" for q in db.tables["questions"] if q["lesson_id"] == l02)
