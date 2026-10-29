"""Test kiểm tra file seed và script nạp dữ liệu (dùng Supabase giả, không cần mạng)."""
import copy
import json

from scripts.import_seed import SEED_DIR, import_file, validate_all, validate_seed
from tests.fake_supabase import FakeSupabase


def load(name="n5_l01.json") -> dict:
    return json.loads((SEED_DIR / name).read_text(encoding="utf-8"))


def test_every_seed_file_in_repo_is_valid():
    files = {p.name: json.loads(p.read_text(encoding="utf-8")) for p in sorted(SEED_DIR.glob("n*_l*.json"))}
    assert files, "phải có ít nhất một file seed"
    assert validate_all(files) == []


def test_too_many_vocabulary_is_rejected():
    data = load()
    data["vocabulary"] = [dict(data["vocabulary"][0], order_no=i) for i in range(1, 22)]
    assert any("tối đa 20 từ" in e for e in validate_seed(data))


def test_question_must_have_four_options_and_explanations():
    data = load()
    data["questions"][0]["options"] = data["questions"][0]["options"][:3]
    assert any("đúng 4 phương án" in e for e in validate_seed(data))

    data = load()
    data["questions"][0]["options"][1]["explain"] = ""
    assert any("thiếu 'text' hoặc 'explain'" in e for e in validate_seed(data))

    data = load()
    data["questions"][0]["explanation"] = "  "
    assert any("BR12" in e for e in validate_seed(data))


def test_grammar_needs_three_examples():
    data = load()
    data["grammar"][0]["examples"] = data["grammar"][0]["examples"][:2]
    assert any("cần ít nhất 3" in e for e in validate_seed(data))


def test_at_most_five_lessons_per_milestone():
    files = {}
    for i in range(1, 7):
        d = copy.deepcopy(load())
        d["lesson"]["code"], d["lesson"]["order_no"] = f"N5_L0{i}", i
        files[f"n5_l0{i}.json"] = d
    assert any("tối đa 5 bài/chặng" in e for e in validate_all(files))


def test_duplicate_lesson_code_across_files():
    files = {"a.json": load(), "b.json": load()}
    assert any("trùng mã bài" in e for e in validate_all(files))


def test_import_writes_everything_and_is_repeatable():
    db = FakeSupabase()
    data = load()
    counts = import_file(db, data)
    assert counts == {"vocabulary": 5, "kanji": 3, "grammar_points": 3, "questions": 3}
    assert len(db.rows("roadmaps")) == 1
    assert db.rows("roadmaps")[0]["status"] == "published"
    assert len(db.rows("milestones")) == 1
    assert len(db.rows("lessons")) == 1 and db.rows("lessons")[0]["is_sample"] is True

    # chạy lại lần 2: không nhân đôi dữ liệu, id bài học và câu hỏi giữ nguyên
    lesson_id = db.rows("lessons")[0]["id"]
    question_ids = sorted(q["id"] for q in db.rows("questions"))
    import_file(db, data)
    assert len(db.rows("roadmaps")) == 1
    assert len(db.rows("lessons")) == 1 and db.rows("lessons")[0]["id"] == lesson_id
    assert len(db.rows("vocabulary")) == 5 and len(db.rows("kanji")) == 3 and len(db.rows("grammar_points")) == 3
    assert sorted(q["id"] for q in db.rows("questions")) == question_ids


def test_second_lesson_reuses_existing_roadmap_and_milestone():
    db = FakeSupabase()
    import_file(db, load())
    second = copy.deepcopy(load())
    second.pop("roadmap")
    second["milestone"] = {"order_no": 1}  # file sau chỉ ghi số chặng
    second["lesson"].update(code="N5_L02", order_no=2, title="Bài 2", is_sample=False)
    for q in second["questions"]:
        q["code"] = q["code"].replace("L01", "L02")
    import_file(db, second)
    assert len(db.rows("roadmaps")) == 1 and len(db.rows("milestones")) == 1
    lessons = sorted(db.rows("lessons"), key=lambda l: l["order_no"])
    assert [l["code"] for l in lessons] == ["N5_L01", "N5_L02"]
    assert lessons[0]["milestone_id"] == lessons[1]["milestone_id"]
