"""Test dữ liệu bài học N5 (backend/db/seed) và script nạp, kể cả chế độ --review (nạp ở trạng thái Chờ duyệt)."""
import pytest

from app.core.security import CurrentUser
from app.modules.admin_content import service as admin_service
from app.modules.learning import service as learning_service
from scripts import import_seed
from tests.fake_supabase import FakeSupabase

FILES = import_seed.load_files([])  # mọi cấp độ: dùng cho các test kiểm tra tính hợp lệ
N5 = import_seed.load_files(import_seed.level_files("N5"))  # các test viết riêng cho lộ trình N5
BY_NAME = dict(FILES)


def test_all_seed_files_valid():
    errors = [e for name, data in FILES for e in import_seed.validate(data, name)]
    assert errors == []
    assert len(FILES) >= 25


def test_lesson_codes_unique_and_five_per_milestone():
    codes = [d["lesson"]["code"] for _, d in FILES]
    assert len(codes) == len(set(codes))
    per_ms: dict[tuple[str, int], int] = {}  # chặng tính theo (cấp độ, số chặng): chặng 1 của N4 khác chặng 1 của N5
    for _, d in FILES:
        key = (d["lesson"]["level"], d["milestone"]["order_no"])
        per_ms[key] = per_ms.get(key, 0) + 1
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

    for name, data in N5:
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


def test_n4_is_separate_roadmap_and_keeps_n5_intact(monkeypatch):
    """Nạp cả N4 và N5: N4 thành lộ trình riêng, lộ trình N5 của học viên vẫn đủ 25 bài N5."""
    assert import_seed.level_files("N5")[:2] == ["n5_l01.json", "n5_l02.json"]
    assert import_seed.level_files("N4") and all(n.startswith("n4_l") for n in import_seed.level_files("N4"))
    fake = FakeSupabase()
    monkeypatch.setattr(learning_service, "get_admin_client", lambda: fake)
    state: dict = {}
    for _, data in FILES:  # theo tên file: n4 trước, n5 sau
        import_seed.import_one(fake, data, state)

    rm = {r["code"]: r["id"] for r in fake.tables["roadmaps"]}
    assert set(rm) == {"ROADMAP_N4", "ROADMAP_N5"}
    ms_rm = {m["id"]: m["roadmap_id"] for m in fake.tables["milestones"]}
    for lesson in fake.tables["lessons"]:
        assert ms_rm[lesson["milestone_id"]] == rm[f"ROADMAP_{lesson['level']}"], lesson["code"]

    roadmap = learning_service.build_roadmap("u1")
    codes = [l["code"] for m in roadmap["milestones"] for l in m["lessons"]]
    assert roadmap["code"] == "ROADMAP_N5" and len(codes) == 25 and all(c.startswith("N5_") for c in codes)


def test_state_roadmap_follows_level():
    """Nạp N4 rồi tới một file N5 không ghi khối roadmap: bài N5 vẫn vào lộ trình N5, không bị gắn vào N4."""
    fake = FakeSupabase()
    state: dict = {}
    import_seed.import_one(fake, BY_NAME["n5_l01.json"], state)
    import_seed.import_one(fake, BY_NAME["n4_l01.json"], state)
    import_seed.import_one(fake, BY_NAME["n5_l02.json"], state)  # file này không có khối roadmap
    rm = {r["id"]: r["code"] for r in fake.tables["roadmaps"]}
    ms = {m["id"]: rm[m["roadmap_id"]] for m in fake.tables["milestones"]}
    l02 = next(l for l in fake.tables["lessons"] if l["code"] == "N5_L02")
    assert ms[l02["milestone_id"]] == "ROADMAP_N5"
