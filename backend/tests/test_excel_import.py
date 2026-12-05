"""Test nhập, xuất bài học bằng Excel (Quản trị > Nhập từ Excel)."""
from io import BytesIO

import pytest
from fastapi.testclient import TestClient
from openpyxl import load_workbook

from app.core.security import CurrentUser, get_current_user
from app.main import app
from app.modules.admin_content import excel_import as xl
from app.modules.admin_content import service as admin_service
from scripts import import_seed
from tests.fake_supabase import FakeSupabase

FILES = [data for _, data in import_seed.load_files(import_seed.level_files("N5"))]  # các test dựa trên thứ tự bài N5
EDITOR = CurrentUser(id="ed1", email="bt@ekigo.vn", role="editor")
MODERATOR = CurrentUser(id="mod1", email="kd@ekigo.vn", role="moderator")


def _edit(content: bytes, fn) -> bytes:
    """Mở file Excel, sửa bằng fn(wb), trả về file mới."""
    wb = load_workbook(BytesIO(content))
    fn(wb)
    out = BytesIO()
    wb.save(out)
    return out.getvalue()


def _sheet_rows(wb, name):
    return [list(r) for r in wb[name].iter_rows(values_only=True)]


@pytest.fixture
def db(monkeypatch):
    fake = FakeSupabase()
    for mod in (xl, admin_service):
        monkeypatch.setattr(mod, "get_admin_client", lambda: fake)
    return fake


@pytest.fixture
def client(db):
    who = {"user": EDITOR}
    app.dependency_overrides[get_current_user] = lambda: who["user"]
    yield TestClient(app), who
    app.dependency_overrides.clear()


def _upload(c, path, content, name="bai.xlsx"):
    return c.post(path, files={"file": (name, content, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")})


# ---------------------------------------------------------------- đọc, ghi file
def test_seed_round_trip_keeps_every_field():
    lessons, issues = xl.parse_workbook(xl.seed_to_workbook(FILES))
    assert issues == []
    assert [l["lesson"]["code"] for l in lessons] == [f["lesson"]["code"] for f in FILES]
    by_code = {f["lesson"]["code"]: f for f in FILES}
    for les in lessons:
        got, want = xl._clean(les), by_code[les["lesson"]["code"]]
        assert got["lesson"] == {"description": None, "is_sample": False, **want["lesson"]}
        for part in ("vocabulary", "kanji", "grammar"):
            assert len(got[part]) == len(want[part])
            for a, b in zip(got[part], want[part]):
                assert {k: a.get(k) or None for k in b} == {k: v or None for k, v in b.items()}
        assert got["questions"] == [{"passage": None, **q} for q in want["questions"]]
    assert lessons[0]["roadmap"]["code"] == "ROADMAP_N5"


def test_template_has_all_sheets_and_headers():
    wb = load_workbook(BytesIO(xl.template_workbook()))
    assert wb.sheetnames == ["Hướng dẫn", "Lộ trình", "Chặng", "Bài", "Từ vựng", "Kanji", "Ngữ pháp", "Câu hỏi"]
    assert _sheet_rows(wb, "Bài")[0][:4] == ["Mã bài", "Cấp độ", "Thứ tự chặng", "Thứ tự trong chặng"]
    assert "Ví dụ 3 tiếng Việt" in _sheet_rows(wb, "Ngữ pháp")[0]
    lessons, issues = xl.parse_workbook(xl.template_workbook())
    assert lessons == [] and issues == []


def test_row_errors_point_to_sheet_and_row():
    base = xl.seed_to_workbook(FILES[:5])

    def break_it(wb):
        wb["Từ vựng"]["C3"] = None  # thiếu cách đọc ở dòng 3
        wb["Ngữ pháp"]["F2"] = None  # mất câu tiếng Nhật của ví dụ 1
        ws = wb["Câu hỏi"]
        header = [c.value for c in ws[1]]
        ws.cell(row=2, column=header.index("Đáp án đúng") + 1, value="E")
        ws.cell(row=3, column=header.index("Kỹ năng") + 1, value="Hát")
        wb["Bài"]["C6"] = "abc"  # thứ tự chặng không phải số

    lessons, issues = xl.parse_workbook(_edit(base, break_it))
    got = {(i["sheet"], i["row"], i["message"]) for i in issues}
    assert ("Từ vựng", 3, "Thiếu cách đọc") in got
    assert ("Ngữ pháp", 2, "Ví dụ 1 thiếu câu tiếng Nhật") in got
    assert ("Ngữ pháp", 2, "Mẫu ngữ pháp cần ít nhất 3 câu ví dụ song ngữ, đang có 2") in got
    assert ("Câu hỏi", 2, "Đáp án đúng phải là A, B, C hoặc D") in got
    assert ("Câu hỏi", 3, "Kỹ năng phải là Từ vựng, Ngữ pháp, Kanji, Nghe hoặc Đọc") in got
    assert ("Bài", 6, "Thứ tự chặng phải là số, đang ghi 'abc'") in got


def test_limits_br08_and_minimum_questions():
    one = FILES[1]  # bài 2: 15 từ, 5 câu hỏi
    big = {**one, "vocabulary": one["vocabulary"] * 2, "questions": one["questions"][:2]}
    _, issues = xl.parse_workbook(xl.seed_to_workbook([FILES[0], big]))
    msgs = [i["message"] for i in issues]
    assert "Bài N5_L02 có 30 từ vựng, tối đa 20" in msgs
    assert "Bài N5_L02 cần ít nhất 3 câu hỏi, đang có 2" in msgs

    six = [FILES[i] for i in range(5)] + [{**FILES[5], "milestone": {"order_no": 3}, "lesson": {**FILES[5]["lesson"], "order_no": 5}}]
    _, issues = xl.parse_workbook(xl.seed_to_workbook(six))
    assert any(i["message"].startswith("Chặng 3 có 6 bài") for i in issues)


def test_bad_codes_and_unknown_lesson_rows():
    def edit(wb):
        wb["Bài"]["A2"] = "N5_K01"
        wb["Bài"]["A3"] = "N5_L01"  # trùng mã với dòng 2 cũ -> giờ dòng 2 là K01, dòng 3 là L01
    lessons, issues = xl.parse_workbook(_edit(xl.seed_to_workbook(FILES[:2]), edit))
    msgs = [i["message"] for i in issues]
    assert any("bài chữ cái" in m for m in msgs)
    orphan = [i for i in issues if i["sheet"] == "Từ vựng" and i["lesson"] == "N5_L02"]
    assert len(orphan) == 1 and orphan[0]["message"].endswith("15 dòng (7-21)")  # gộp, không báo từng dòng
    assert xl._ranges([5, 6, 7, 10, 12, 13]) == "5-7, 10, 12-13"


def test_compounds_and_blank_question_codes():
    def edit(wb):
        ws = wb["Kanji"]
        ws["I2"] = "日本人|にほんじん|người Nhật; 人口|じんこう|dân số; số người\n人|ひと"
        ws = wb["Câu hỏi"]
        for row in range(2, ws.max_row + 1):
            ws.cell(row=row, column=2, value=None)
    lessons, issues = xl.parse_workbook(_edit(xl.seed_to_workbook(FILES[:1]), edit))
    assert issues == []
    assert lessons[0]["kanji"][0]["compounds"] == [
        {"word": "日本人", "furigana": "にほんじん", "meaning_vi": "người Nhật"},
        {"word": "人口", "furigana": "じんこう", "meaning_vi": "dân số; số người"},
        {"word": "人", "furigana": "ひと", "meaning_vi": ""},
    ]
    assert [q["code"] for q in lessons[0]["questions"]] == [f"Q_N5_L01_{i:03d}" for i in range(1, 6)]


def test_not_an_excel_file():
    lessons, issues = xl.parse_workbook(b"hello")
    assert lessons == [] and "Không đọc được file" in issues[0]["message"]


# ---------------------------------------------------------------- API
def test_preview_import_review_publish_flow(client, db):
    c, who = client
    content = xl.seed_to_workbook(FILES[:5])

    r = _upload(c, "/api/admin/content/excel/preview", content)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["ok"] and body["errors"] == []
    assert [(l["code"], l["action"]) for l in body["lessons"]] == [(f"N5_L0{i}", "create") for i in range(1, 6)]
    assert db.tables.get("lessons", []) == []  # xem trước không ghi gì

    r = _upload(c, "/api/admin/content/excel/import", content)
    assert r.status_code == 200, r.text
    assert r.json()["imported"] == ["N5_L01", "N5_L02", "N5_L03", "N5_L04", "N5_L05"]
    lessons = {l["code"]: l for l in db.tables["lessons"]}
    assert all(l["status"] == "pending_review" and l["created_by"] == EDITOR.id for l in lessons.values())
    assert all(q["status"] == "pending_review" and q["created_by"] == EDITOR.id for q in db.tables["questions"])
    assert len(db.tables["vocabulary"]) == sum(len(f["vocabulary"]) for f in FILES[:5])

    # Người nhập không tự duyệt được (BR13); người khác duyệt và xuất bản được
    l01 = lessons["N5_L01"]["id"]
    with pytest.raises(Exception):
        admin_service.review(EDITOR, "lesson", l01, "approve", None)
    admin_service.review(MODERATOR, "lesson", l01, "approve", None)
    admin_service.publish_lesson(l01)

    # Nhập lại: bài đã xuất bản giữ nguyên, bài khác cập nhật, không sinh bản trùng
    r = _upload(c, "/api/admin/content/excel/preview", content)
    assert {l["code"]: l["action"] for l in r.json()["lessons"]} == {
        "N5_L01": "skip", "N5_L02": "update", "N5_L03": "update", "N5_L04": "update", "N5_L05": "update"
    }
    r = _upload(c, "/api/admin/content/excel/import", content)
    assert r.json()["skipped"] == ["N5_L01"]
    assert len(db.tables["lessons"]) == 5
    assert len(db.tables["questions"]) == sum(len(f["questions"]) for f in FILES[:5])
    assert next(l for l in db.tables["lessons"] if l["code"] == "N5_L01")["status"] == "published"


def test_import_with_errors_writes_nothing(client, db):
    c, _ = client
    bad = _edit(xl.seed_to_workbook(FILES[:2]), lambda wb: wb["Từ vựng"].__setitem__("E2", None))
    r = _upload(c, "/api/admin/content/excel/import", bad)
    body = r.json()
    assert not body["ok"] and body["imported"] == []
    assert ("Từ vựng", 2) in {(e["sheet"], e["row"]) for e in body["errors"]}
    assert db.tables.get("lessons", []) == []


def test_preview_checks_database_milestone_capacity_and_kana(client, db):
    c, _ = client
    state: dict = {}
    for f in FILES[:5]:  # chặng 3 đã đủ 5 bài
        import_seed.import_one(db, f, state)
    db.tables["lessons"].append({"id": "k1", "code": "N5_K01", "kind": "kana", "status": "published", "milestone_id": None})
    extra = {
        **FILES[5],
        "milestone": {"order_no": 3},
        "lesson": {**FILES[5]["lesson"], "code": "N5_L26", "order_no": 5},
        "questions": [{**q, "code": q["code"].replace("L06", "L26")} for q in FILES[5]["questions"]],
    }
    r = _upload(c, "/api/admin/content/excel/preview", xl.seed_to_workbook([extra]))
    body = r.json()
    assert not body["ok"]
    assert any(e["message"].startswith("Chặng 3 sẽ có 6 bài") for e in body["errors"])

    # Mã câu hỏi đang thuộc bài khác
    clash = {**extra, "milestone": {"order_no": 4}, "questions": FILES[0]["questions"] + FILES[5]["questions"][:2]}
    r = _upload(c, "/api/admin/content/excel/preview", xl.seed_to_workbook([clash]))
    assert any("đang thuộc bài khác" in e["message"] for e in r.json()["errors"])

    # Chặng chưa có trong database và không có ở sheet Chặng
    lost = {**extra, "milestone": {"order_no": 9}}
    r = _upload(c, "/api/admin/content/excel/preview", xl.seed_to_workbook([lost]))
    assert any(e["message"].startswith("Chưa có chặng 9") for e in r.json()["errors"])


def test_export_round_trip_from_database(client, db):
    c, _ = client
    state: dict = {}
    for f in FILES[:6]:
        import_seed.import_one(db, f, state)
    # chặng chữ cái và bài kana không được xuất
    rm = db.tables["roadmaps"][0]["id"]
    db.tables["milestones"].append({"id": "mk", "roadmap_id": rm, "order_no": 1, "title": "Nhập môn 1: Hiragana", "pass_ratio": 0.8})
    db.tables["lessons"].append({"id": "k1", "code": "N5_K01", "kind": "kana", "status": "published", "milestone_id": "mk", "order_no": 1, "title": "Hiragana", "level": "N5"})
    l02 = next(l["id"] for l in db.tables["lessons"] if l["code"] == "N5_L02")
    next(q for q in db.tables["questions"] if q["lesson_id"] == l02)["status"] = "archived"

    r = c.get("/api/admin/content/excel/export?roadmap=ROADMAP_N5")
    assert r.status_code == 200
    assert "bai_hoc_ROADMAP_N5.xlsx" in r.headers["content-disposition"]
    lessons, issues = xl.parse_workbook(r.content)
    assert issues == []
    assert [l["lesson"]["code"] for l in lessons] == [f["lesson"]["code"] for f in FILES[:6]]
    wb = load_workbook(BytesIO(r.content))
    assert [row[0] for row in _sheet_rows(wb, "Chặng")[1:]] == [3, 4]
    assert len(lessons[1]["questions"]) == len(FILES[1]["questions"]) - 1  # câu đã lưu trữ không xuất

    assert c.get("/api/admin/content/excel/export?roadmap=ROADMAP_N9").status_code == 404
    t = c.get("/api/admin/content/excel/template")
    assert t.status_code == 200 and t.content[:2] == b"PK"


def test_only_editors_can_import_and_only_xlsx(client):
    c, who = client
    who["user"] = MODERATOR
    assert _upload(c, "/api/admin/content/excel/preview", xl.template_workbook()).status_code == 403
    who["user"] = EDITOR
    assert _upload(c, "/api/admin/content/excel/preview", b"a,b", name="bai.csv").status_code == 422
