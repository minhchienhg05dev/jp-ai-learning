"""Test trang công khai (UC01), CMS (UC23), ngân hàng câu hỏi (UC26), kiểm duyệt (UC25)."""
import pytest
from fastapi.testclient import TestClient

from app.core.security import CurrentUser, get_current_user
from app.main import app
from app.modules.admin_content import service as admin_service
from app.modules.catalog import service as catalog_service
from app.modules.learning import service as learning_service
from tests.fake_supabase import FakeSupabase
from tests.test_learning_quiz_ai import _seed

EDITOR = CurrentUser(id="editor-1", email="bt@x.vn", role="editor")
EDITOR_2 = CurrentUser(id="editor-2", email="bt2@x.vn", role="editor")
MODERATOR = CurrentUser(id="mod-1", email="kd@x.vn", role="moderator")
LEARNER = CurrentUser(id="u1", email="hv@x.vn", role="learner")


@pytest.fixture
def ctx(monkeypatch):
    db = FakeSupabase()
    ids = _seed(db)
    db.tables["lessons"][0]["is_sample"] = True
    db.tables["profiles"] = [
        {"id": "editor-1", "display_name": "Biên tập"},
        {"id": "mod-1", "display_name": "Kiểm duyệt"},
    ]
    for mod in (admin_service, catalog_service, learning_service):
        monkeypatch.setattr(mod, "get_admin_client", lambda: db)
    client = TestClient(app)

    def as_user(user):
        app.dependency_overrides[get_current_user] = lambda: user
        return client

    yield as_user, db, ids
    app.dependency_overrides.clear()


def _option(key, ok=False):
    return {"key": key, "text": f"phương án {key}", "explain": ("Đúng" if ok else "Sai") + f": vì {key}"}


def _question(lesson_id, n=1):
    return {
        "lesson_id": lesson_id,
        "skill": "grammar",
        "question_text": f"Câu {n}: わたし（　）がくせいです。",
        "options": [_option("A", True), _option("B"), _option("C"), _option("D")],
        "correct_key": "A",
        "explanation": "は đánh dấu chủ đề",
    }


GRAMMAR = [{"pattern": "これは N です", "meaning_vi": "Đây là N", "examples": [{"ja": "これは本です。", "vi": "Đây là sách."}] * 3}]
VOCAB = [{"word": "本", "furigana": "ほん", "meaning_vi": "sách"}]


# ---------------------------------------------------------------- UC01
def test_catalog_public(ctx):
    as_user, _, ids = ctx
    app.dependency_overrides.clear()
    client = TestClient(app)
    cards = client.get("/api/catalog/roadmaps").json()
    assert cards[0]["code"] == "ROADMAP_N5" and cards[0]["lesson_count"] == 2
    detail = client.get("/api/catalog/roadmaps/ROADMAP_N5").json()
    assert [l["is_sample"] for l in detail["milestones"][0]["lessons"]] == [True, False]
    assert "questions" not in str(detail)
    sample = client.get(f"/api/catalog/sample-lessons/{ids['l1']}")
    assert sample.status_code == 200 and len(sample.json()["vocabulary"]) == 5
    assert client.get(f"/api/catalog/sample-lessons/{ids['l2']}").status_code == 403
    assert client.get("/api/catalog/roadmaps/KHONG_CO").status_code == 404


def test_catalog_hides_draft(ctx):
    _, db, _ = ctx
    app.dependency_overrides.clear()
    db.tables["roadmaps"][0]["status"] = "draft"
    assert TestClient(app).get("/api/catalog/roadmaps").json() == []


# ---------------------------------------------------------------- phân quyền
def test_roles(ctx):
    as_user, _, _ = ctx
    assert as_user(LEARNER).get("/api/admin/content/lessons").status_code == 403
    assert as_user(MODERATOR).post("/api/admin/content/lessons", json={"code": "N5_L06", "title": "Bài 6", "level": "N5"}).status_code == 403
    assert as_user(EDITOR).post("/api/admin/content/reviews", json={"entity_type": "lesson", "entity_id": "x", "decision": "approve"}).status_code == 403


def test_review_queue_loose_question_and_empty(ctx):
    """Câu hỏi lẻ (thêm vào bài đã xuất bản) hiện riêng trong hàng chờ, kèm mã bài và tên người soạn."""
    as_user, db, ids = ctx
    mod = as_user(MODERATOR)
    assert mod.get("/api/admin/content/reviews/queue").json() == []

    ed = as_user(EDITOR)
    q = ed.post("/api/admin/content/questions", json=_question(ids["l1"], 9)).json()
    assert ed.post(f"/api/admin/content/questions/{q['id']}/submit").status_code == 200

    queue = as_user(MODERATOR).get("/api/admin/content/reviews/queue").json()
    l1_code = next(l["code"] for l in db.tables["lessons"] if l["id"] == ids["l1"])
    assert [(i["entity_type"], i["id"], i["lesson_code"], i["created_by_name"]) for i in queue] == [
        ("question", q["id"], l1_code, "Biên tập")
    ]


# ---------------------------------------------------------------- UC23 + UC26 + UC25 trọn luồng demo bước 7 - 8
def test_full_flow_editor_to_learner(ctx):
    as_user, db, _ = ctx
    ed = as_user(EDITOR)
    lesson = ed.post("/api/admin/content/lessons", json={"code": "N5_L03", "title": "Bài 3 - Đồ vật", "level": "N5", "milestone_id": "m1", "order_no": 3}).json()
    lid = lesson["id"]
    assert lesson["status"] == "draft"

    # Chưa đủ nội dung -> không gửi duyệt được
    assert ed.post(f"/api/admin/content/lessons/{lid}/submit").status_code == 422

    saved = ed.put(f"/api/admin/content/lessons/{lid}/vocabulary", json={"items": VOCAB})
    assert saved.status_code == 200 and len(saved.json()["vocabulary"]) == len(VOCAB)
    assert len([v for v in db.tables["vocabulary"] if v["lesson_id"] == lid]) == len(VOCAB)
    assert ed.put(f"/api/admin/content/lessons/{lid}/grammar", json={"items": GRAMMAR}).status_code == 200
    codes = [ed.post("/api/admin/content/questions", json=_question(lid, n)).json()["code"] for n in (1, 2, 3)]
    assert codes == ["Q_N5_L03_001", "Q_N5_L03_002", "Q_N5_L03_003"]

    detail = ed.post(f"/api/admin/content/lessons/{lid}/submit").json()
    assert detail["status"] == "pending_review"
    assert {q["status"] for q in detail["questions"]} == {"pending_review"}
    # database cũng đã đổi, không chỉ kết quả trả về
    assert next(l for l in db.tables["lessons"] if l["id"] == lid)["status"] == "pending_review"
    assert {q["status"] for q in db.tables["questions"] if q["lesson_id"] == lid} == {"pending_review"}

    # Đang chờ duyệt thì không sửa được
    assert ed.put(f"/api/admin/content/lessons/{lid}", json={"title": "Đổi tên"}).status_code == 409

    # BR13: người soạn tự duyệt -> 403 (dù có quyền superadmin cũng vậy)
    boss = CurrentUser(id="editor-1", email="bt@x.vn", role="superadmin")
    assert as_user(boss).post("/api/admin/content/reviews", json={"entity_type": "lesson", "entity_id": lid, "decision": "approve"}).status_code == 403

    mod = as_user(MODERATOR)
    queue = mod.get("/api/admin/content/reviews/queue").json()
    assert [(i["entity_type"], i["code"], i["question_count"]) for i in queue] == [("lesson", "N5_L03", 3)]

    # Yêu cầu sửa phải có nhận xét
    assert mod.post("/api/admin/content/reviews", json={"entity_type": "lesson", "entity_id": lid, "decision": "request_changes"}).status_code == 422
    assert mod.post("/api/admin/content/reviews", json={"entity_type": "lesson", "entity_id": lid, "decision": "request_changes", "comment": "Thêm nghĩa"}).json()["status"] == "needs_changes"

    # Người soạn thấy nhận xét, sửa rồi gửi lại
    ed = as_user(EDITOR)
    assert ed.get(f"/api/admin/content/lessons/{lid}").json()["reviews"][0]["comment"] == "Thêm nghĩa"
    assert ed.put(f"/api/admin/content/lessons/{lid}", json={"description": "Đã thêm"}).status_code == 200
    ed.post(f"/api/admin/content/lessons/{lid}/submit")

    mod = as_user(MODERATOR)
    assert mod.post("/api/admin/content/reviews", json={"entity_type": "lesson", "entity_id": lid, "decision": "approve"}).json()["status"] == "approved"
    pub = mod.post(f"/api/admin/content/lessons/{lid}/publish").json()
    assert pub == {"lesson_id": lid, "status": "published", "published_questions": 3}
    assert len(db.tables["content_reviews"]) == 2

    # Học viên thấy bài mới trong lộ trình (đang khoá vì chưa học bài trước)
    roadmap = as_user(LEARNER).get("/api/learning/my-roadmap").json()
    assert "N5_L03" in [l["code"] for l in roadmap["milestones"][0]["lessons"]]

    # Ẩn bài
    assert as_user(MODERATOR).post(f"/api/admin/content/lessons/{lid}/hide").json()["status"] == "hidden"


def test_lesson_rules(ctx):
    as_user, _, _ = ctx
    ed = as_user(EDITOR)
    assert ed.post("/api/admin/content/lessons", json={"code": "sai-ma", "title": "Bài", "level": "N5"}).status_code == 422
    assert ed.post("/api/admin/content/lessons", json={"code": "N5_L01", "title": "Trùng mã", "level": "N5"}).status_code == 409
    lid = ed.post("/api/admin/content/lessons", json={"code": "N5_L09", "title": "Bài 9", "level": "N5"}).json()["id"]
    assert ed.put(f"/api/admin/content/lessons/{lid}/vocabulary", json={"items": VOCAB * 21}).status_code == 422
    two_examples = [{**GRAMMAR[0], "examples": GRAMMAR[0]["examples"][:2]}]
    assert ed.put(f"/api/admin/content/lessons/{lid}/grammar", json={"items": two_examples}).status_code == 422


def test_question_rules(ctx):
    as_user, _, _ = ctx
    ed = as_user(EDITOR)
    lid = ed.post("/api/admin/content/lessons", json={"code": "N5_L09", "title": "Bài 9", "level": "N5"}).json()["id"]
    three = {**_question(lid), "options": _question(lid)["options"][:3]}
    assert ed.post("/api/admin/content/questions", json=three).status_code == 422
    no_explain = _question(lid)
    no_explain["options"][1]["explain"] = ""
    assert ed.post("/api/admin/content/questions", json=no_explain).status_code == 422
    dup = _question(lid)
    dup["options"][1]["key"] = "A"
    assert ed.post("/api/admin/content/questions", json=dup).status_code == 422

    qid = ed.post("/api/admin/content/questions", json=_question(lid)).json()["id"]
    assert ed.post(f"/api/admin/content/questions/{qid}/archive").json()["status"] == "archived"
    assert ed.get(f"/api/admin/content/questions?lesson_id={lid}&status=archived").json()[0]["id"] == qid


def test_publish_requires_milestone(ctx):
    as_user, db, _ = ctx
    ed = as_user(EDITOR)
    lid = ed.post("/api/admin/content/lessons", json={"code": "N5_L09", "title": "Bài 9", "level": "N5"}).json()["id"]
    next(l for l in db.tables["lessons"] if l["id"] == lid)["status"] = "approved"
    assert as_user(MODERATOR).post(f"/api/admin/content/lessons/{lid}/publish").status_code == 422


# ---------------------------------------------------------------- danh sách bài (hỏi song song, đếm vượt giới hạn dòng)
LIST_KEYS = {"id", "code", "title", "level", "status", "milestone_id", "order_no", "is_sample", "created_by_name", "updated_at", "counts"}


def _expected_counts(db, lesson_id):
    n = lambda t: sum(1 for r in db.tables.get(t, []) if r["lesson_id"] == lesson_id)  # noqa: E731
    live_q = sum(1 for q in db.tables["questions"] if q["lesson_id"] == lesson_id and q["status"] != "archived")
    return {"vocabulary": n("vocabulary"), "kanji": n("kanji"), "grammar": n("grammar_points"), "questions": live_q}


def test_lesson_list_counts(ctx):
    as_user, db, ids = ctx
    db.tables["questions"][0]["status"] = "archived"  # câu đã lưu trữ không tính
    db.tables["lessons"][1]["created_by"] = "editor-1"
    rows = as_user(EDITOR).get("/api/admin/content/lessons").json()
    assert [r["code"] for r in rows] == ["N5_L01", "N5_L02"]
    l1, l2 = rows
    assert set(l1) == LIST_KEYS and l1["is_sample"] is True
    assert l1["counts"] == _expected_counts(db, ids["l1"])
    assert l1["counts"]["vocabulary"] > 0 and l1["counts"]["questions"] == len(db.tables["questions"]) - 1
    assert l2["counts"] == {"vocabulary": 0, "kanji": 0, "grammar": 0, "questions": 0}
    assert l2["created_by_name"] == "Biên tập" and l1["created_by_name"] is None


def test_lesson_list_filter(ctx):
    as_user, db, ids = ctx
    db.tables["lessons"][1]["status"] = "approved"
    ed = as_user(EDITOR)
    approved = ed.get("/api/admin/content/lessons?status=approved").json()  # trang Kiểm duyệt dùng
    assert [r["id"] for r in approved] == [ids["l2"]] and approved[0]["counts"]["vocabulary"] == 0
    published = ed.get("/api/admin/content/lessons?status=published").json()
    assert [r["id"] for r in published] == [ids["l1"]] and published[0]["counts"] == _expected_counts(db, ids["l1"])
    assert ed.get("/api/admin/content/lessons?status=hidden").json() == []
    assert ed.get("/api/admin/content/lessons?level=N4").json() == []


def test_lesson_list_counts_beyond_row_limit(ctx):
    as_user, db, ids = ctx
    db.max_rows = 2  # Supabase cắt bớt dòng mỗi lần hỏi mà không báo lỗi; số đếm vẫn phải đủ
    expected = _expected_counts(db, ids["l1"])
    assert expected["vocabulary"] > 2 and expected["questions"] > 2
    ed = as_user(EDITOR)
    for path in ("/api/admin/content/lessons", "/api/admin/content/lessons?status=published"):
        l1 = next(r for r in ed.get(path).json() if r["id"] == ids["l1"])
        assert l1["counts"] == expected
