// Biên soạn bài học (UC23) - Phụ trách: Long - Đợt 1
// 5 tab: Thông tin, Từ vựng, Kanji, Ngữ pháp, Câu hỏi. Chỉ sửa được khi bài là Nháp hoặc Cần sửa.
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../../lib/api";
import AdminShell, { EDITABLE, Notice, StatusBadge, btnCls, btnGhostCls, inputCls, useRoles } from "./adminUi";
import QuestionForm, { QuestionPreview } from "./QuestionForm";

const TABS = [
  { key: "info", label: "Thông tin" },
  { key: "vocabulary", label: "Từ vựng" },
  { key: "kanji", label: "Kanji" },
  { key: "grammar", label: "Ngữ pháp" },
  { key: "questions", label: "Câu hỏi" },
];

// ---------------------------------------------------------------- bảng sửa từng dòng
function RowsEditor({ columns, rows, setRows, readOnly, max, newRow }) {
  const update = (i, key, value) => setRows(rows.map((r, j) => (j === i ? { ...r, [key]: value } : r)));
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-left text-muted">
          <tr>
            <th className="w-8 py-1">#</th>
            {columns.map((c) => (
              <th key={c.key} className="py-1 pr-2 font-normal">
                {c.label}
                {c.required && <span className="text-err"> *</span>}
              </th>
            ))}
            {!readOnly && <th />}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-line align-top">
              <td className="py-1.5 text-muted">{i + 1}</td>
              {columns.map((c) => (
                <td key={c.key} className="py-1.5 pr-2">
                  {c.textarea ? (
                    <textarea
                      rows={3}
                      className={`${inputCls} ${c.jp ? "font-jp" : ""}`}
                      placeholder={c.placeholder}
                      value={r[c.key] ?? ""}
                      readOnly={readOnly}
                      onChange={(e) => update(i, c.key, e.target.value)}
                    />
                  ) : (
                    <input
                      className={`${inputCls} ${c.jp ? "font-jp" : ""}`}
                      placeholder={c.placeholder}
                      value={r[c.key] ?? ""}
                      readOnly={readOnly}
                      onChange={(e) => update(i, c.key, e.target.value)}
                    />
                  )}
                </td>
              ))}
              {!readOnly && (
                <td className="py-1.5">
                  <button type="button" className="text-err" onClick={() => setRows(rows.filter((_, j) => j !== i))} aria-label="Xoá dòng">
                    ✕
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {!readOnly && (
        <button
          type="button"
          className={`${btnGhostCls} mt-3`}
          disabled={rows.length >= max}
          onClick={() => setRows([...rows, newRow()])}
        >
          + Thêm dòng ({rows.length}/{max})
        </button>
      )}
    </div>
  );
}

// Chuyển dữ liệu giữa dạng lưu (mảng) và dạng ô nhập (mỗi dòng một mục, các phần cách bằng |)
const toLines = (items, keys) => items.map((x) => keys.map((k) => x[k] || "").join(" | ")).join("\n");
const fromLines = (text, keys) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split("|").map((p) => p.trim());
      return Object.fromEntries(keys.map((k, i) => [k, parts[i] || ""]));
    });

const PARTS = {
  vocabulary: {
    max: 20,
    columns: [
      { key: "word", label: "Từ", required: true, jp: true, placeholder: "学生" },
      { key: "furigana", label: "Furigana", required: true, jp: true, placeholder: "がくせい" },
      { key: "han_viet", label: "Hán Việt", placeholder: "HỌC SINH" },
      { key: "meaning_vi", label: "Nghĩa", required: true },
      { key: "example_ja", label: "Ví dụ (Nhật)", jp: true },
      { key: "example_vi", label: "Ví dụ (Việt)" },
    ],
    newRow: () => ({ word: "", furigana: "", han_viet: "", meaning_vi: "", example_ja: "", example_vi: "" }),
    load: (items) => items.map((v) => ({ ...v })),
    save: (rows) =>
      rows.map((r) => ({
        word: r.word.trim(),
        furigana: r.furigana.trim(),
        han_viet: r.han_viet?.trim() || null,
        meaning_vi: r.meaning_vi.trim(),
        example_ja: r.example_ja?.trim() || null,
        example_vi: r.example_vi?.trim() || null,
      })),
  },
  kanji: {
    max: 5,
    columns: [
      { key: "character", label: "Chữ", required: true, jp: true, placeholder: "人" },
      { key: "han_viet", label: "Hán Việt", placeholder: "NHÂN" },
      { key: "meaning_vi", label: "Nghĩa", required: true },
      { key: "on_reading", label: "Âm On", jp: true },
      { key: "kun_reading", label: "Âm Kun", jp: true },
      { key: "radical", label: "Bộ thủ", jp: true },
      { key: "stroke_count", label: "Số nét" },
      { key: "compounds_text", label: "Từ ghép (mỗi dòng: từ | cách đọc | nghĩa)", textarea: true, jp: true },
    ],
    newRow: () => ({ character: "", han_viet: "", meaning_vi: "", on_reading: "", kun_reading: "", radical: "", stroke_count: "", compounds_text: "" }),
    load: (items) => items.map((k) => ({ ...k, stroke_count: k.stroke_count ?? "", compounds_text: toLines(k.compounds || [], ["word", "furigana", "meaning_vi"]) })),
    save: (rows) =>
      rows.map((r) => ({
        character: r.character.trim(),
        han_viet: r.han_viet?.trim() || null,
        meaning_vi: r.meaning_vi.trim(),
        on_reading: r.on_reading?.trim() || null,
        kun_reading: r.kun_reading?.trim() || null,
        radical: r.radical?.trim() || null,
        stroke_count: r.stroke_count ? Number(r.stroke_count) : null,
        compounds: fromLines(r.compounds_text || "", ["word", "furigana", "meaning_vi"]),
      })),
  },
  grammar: {
    max: 3,
    columns: [
      { key: "pattern", label: "Mẫu câu", required: true, jp: true, placeholder: "N1 は N2 です" },
      { key: "meaning_vi", label: "Nghĩa", required: true },
      { key: "usage", label: "Cách dùng", textarea: true },
      { key: "notes", label: "Lưu ý", textarea: true },
      { key: "examples_text", label: "Ví dụ, ít nhất 3 (mỗi dòng: câu Nhật | câu Việt)", required: true, textarea: true, jp: true },
    ],
    newRow: () => ({ pattern: "", meaning_vi: "", usage: "", notes: "", examples_text: "" }),
    load: (items) => items.map((g) => ({ ...g, examples_text: toLines(g.examples || [], ["ja", "vi"]) })),
    save: (rows) =>
      rows.map((r) => ({
        pattern: r.pattern.trim(),
        meaning_vi: r.meaning_vi.trim(),
        usage: r.usage?.trim() || null,
        notes: r.notes?.trim() || null,
        examples: fromLines(r.examples_text || "", ["ja", "vi"]),
      })),
  },
};

function PartTab({ lesson, part, readOnly, onSaved }) {
  const cfg = PARTS[part];
  const [rows, setRows] = useState(() => cfg.load(lesson[part]));
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const missing = rows.findIndex((r) => cfg.columns.some((c) => c.required && !String(r[c.key] ?? "").trim()));
      if (missing >= 0) throw new Error(`Dòng ${missing + 1} còn thiếu ô bắt buộc (*)`);
      const updated = await api.put(`/admin/content/lessons/${lesson.id}/${part}`, { items: cfg.save(rows) });
      onSaved(updated);
      setMessage("Đã lưu");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <Notice error={error} message={message} />
      <RowsEditor columns={cfg.columns} rows={rows} setRows={setRows} readOnly={readOnly} max={cfg.max} newRow={cfg.newRow} />
      {!readOnly && (
        <button className={`${btnCls} mt-4`} onClick={save} disabled={busy}>
          {busy ? "Đang lưu..." : "Lưu phần này"}
        </button>
      )}
    </div>
  );
}

function InfoTab({ lesson, readOnly, milestones, onSaved }) {
  const [form, setForm] = useState({
    title: lesson.title,
    milestone_id: lesson.milestone_id || "",
    order_no: lesson.order_no,
    description: lesson.description || "",
    is_sample: Boolean(lesson.is_sample),
  });
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  async function save() {
    setError("");
    setMessage("");
    try {
      const updated = await api.put(`/admin/content/lessons/${lesson.id}`, {
        ...form,
        milestone_id: form.milestone_id || null,
        order_no: Number(form.order_no) || 1,
      });
      onSaved(updated);
      setMessage("Đã lưu");
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div className="max-w-2xl">
      <Notice error={error} message={message} />
      <div className="grid gap-3 md:grid-cols-2">
        <label className="text-sm md:col-span-2">
          Tên bài
          <input className={inputCls} value={form.title} onChange={set("title")} readOnly={readOnly} />
        </label>
        <label className="text-sm">
          Chặng
          <select className={inputCls} value={form.milestone_id} onChange={set("milestone_id")} disabled={readOnly}>
            <option value="">Chưa gán</option>
            {milestones.map((m) => (
              <option key={m.id} value={m.id}>
                {m.roadmap_code} · {m.title}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          Thứ tự trong chặng
          <input type="number" min="1" className={inputCls} value={form.order_no} onChange={set("order_no")} readOnly={readOnly} />
        </label>
        <label className="text-sm md:col-span-2">
          Mô tả
          <textarea rows={2} className={inputCls} value={form.description} onChange={set("description")} readOnly={readOnly} />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.is_sample} onChange={set("is_sample")} disabled={readOnly} className="accent-brand" />
          Bài mẫu cho khách học thử
        </label>
      </div>
      {!readOnly && (
        <button className={`${btnCls} mt-4`} onClick={save}>
          Lưu thông tin
        </button>
      )}
    </div>
  );
}

function QuestionsTab({ lesson, canEdit, onChanged }) {
  const [editing, setEditing] = useState(null); // null | "new" | câu hỏi đang sửa
  const [error, setError] = useState("");
  // Bài đã xuất bản vẫn thêm được câu mới; câu đó tự gửi duyệt riêng
  const lessonEditable = EDITABLE.includes(lesson.status);

  async function act(path, confirmText) {
    if (confirmText && !window.confirm(confirmText)) return;
    setError("");
    try {
      await api.post(path);
      onChanged();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">Mỗi bài cần ít nhất 3 câu hỏi. Mỗi câu đúng 4 phương án, phương án nào cũng có giải thích (BR12).</p>
      <Notice error={error} />
      {lesson.questions.map((q) =>
        editing?.id === q.id ? (
          <QuestionForm key={q.id} lessonId={lesson.id} initial={q} onSaved={() => (setEditing(null), onChanged())} onCancel={() => setEditing(null)} />
        ) : (
          <div key={q.id}>
            <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-muted">
              <span className="font-mono">{q.code}</span>
              <StatusBadge status={q.status} />
              {canEdit && EDITABLE.includes(q.status) && (
                <>
                  <button className="text-brand underline" onClick={() => setEditing(q)}>
                    Sửa
                  </button>
                  {!lessonEditable && (
                    <button className="text-brand underline" onClick={() => act(`/admin/content/questions/${q.id}/submit`)}>
                      Gửi duyệt câu này
                    </button>
                  )}
                  <button
                    className="text-err underline"
                    onClick={() => act(`/admin/content/questions/${q.id}/archive`, `Lưu trữ câu ${q.code}? Câu sẽ không còn trong bài.`)}
                  >
                    Lưu trữ
                  </button>
                </>
              )}
            </div>
            <QuestionPreview q={q} />
          </div>
        ),
      )}
      {canEdit &&
        (editing === "new" ? (
          <QuestionForm lessonId={lesson.id} onSaved={() => (setEditing(null), onChanged())} onCancel={() => setEditing(null)} />
        ) : (
          <button className={btnGhostCls} onClick={() => setEditing("new")}>
            + Thêm câu hỏi
          </button>
        ))}
    </div>
  );
}

export default function LessonEditorPage() {
  const { lessonId } = useParams();
  const { canEdit } = useRoles();
  const [lesson, setLesson] = useState(null);
  const [milestones, setMilestones] = useState([]);
  const [tab, setTab] = useState("info");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(() => {
    api.get(`/admin/content/lessons/${lessonId}`).then(setLesson).catch((e) => setError(e.message));
  }, [lessonId]);

  useEffect(() => {
    load();
    api.get("/admin/content/milestones").then(setMilestones).catch(() => {});
  }, [load]);

  if (!lesson) return <AdminShell title="Bài học">{error ? <Notice error={error} /> : <p className="text-muted">Đang tải...</p>}</AdminShell>;

  const readOnly = !canEdit || !EDITABLE.includes(lesson.status);
  const lastReview = lesson.reviews[0];

  async function submit() {
    setError("");
    setMessage("");
    try {
      setLesson(await api.post(`/admin/content/lessons/${lesson.id}/submit`));
      setMessage("Đã gửi duyệt. Kiểm duyệt viên sẽ xem bài cùng các câu hỏi.");
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <AdminShell
      title={
        <span>
          <span className="mr-2 font-mono text-base text-muted">{lesson.code}</span>
          {lesson.title}
        </span>
      }
      actions={
        <div className="flex items-center gap-3">
          <StatusBadge status={lesson.status} />
          {canEdit && EDITABLE.includes(lesson.status) && (
            <button className={btnCls} onClick={submit}>
              Gửi duyệt
            </button>
          )}
        </div>
      }
    >
      <Link to="/admin/bai-hoc" className="text-sm text-muted hover:text-brand">
        ← Danh sách bài
      </Link>
      <div className="mt-3">
        <Notice error={error} message={message} />
      </div>
      {lastReview && lastReview.decision !== "approve" && (
        <div className="mb-4 rounded-lg border border-orange-200 bg-orange-50 p-3 text-sm">
          <b>Nhận xét của {lastReview.reviewer_name || "kiểm duyệt viên"}:</b> {lastReview.comment}
        </div>
      )}
      {readOnly && canEdit && (
        <p className="mb-4 text-sm text-muted">Bài đang ở trạng thái không sửa được. Chỉ sửa khi bài là Nháp hoặc Cần sửa.</p>
      )}
      <div className="mb-4 flex flex-wrap gap-1 border-b border-line">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm ${tab === t.key ? "border-brand font-medium text-brand" : "border-transparent text-muted"}`}
          >
            {t.label}
            {t.key !== "info" && ` (${lesson[t.key].length})`}
          </button>
        ))}
      </div>
      {tab === "info" && <InfoTab key={lesson.updated_at} lesson={lesson} readOnly={readOnly} milestones={milestones} onSaved={setLesson} />}
      {["vocabulary", "kanji", "grammar"].includes(tab) && (
        <PartTab key={`${tab}-${lesson.status}`} lesson={lesson} part={tab} readOnly={readOnly} onSaved={setLesson} />
      )}
      {tab === "questions" && <QuestionsTab lesson={lesson} canEdit={canEdit} onChanged={load} />}
    </AdminShell>
  );
}
