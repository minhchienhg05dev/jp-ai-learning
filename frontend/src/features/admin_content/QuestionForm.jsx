// Form soạn câu hỏi trắc nghiệm theo mẫu biểu MB02, kiểm tra BR12 trước khi gửi. Phụ trách: Long.
import { useState } from "react";
import { api } from "../../lib/api";
import { Notice, SKILLS, btnCls, btnGhostCls, inputCls } from "./adminUi";

const KEYS = ["A", "B", "C", "D"];

function emptyQuestion(lessonId) {
  return {
    lesson_id: lessonId,
    skill: "grammar",
    question_text: "",
    passage: "",
    options: KEYS.map((key) => ({ key, text: "", explain: "" })),
    correct_key: "A",
    explanation: "",
    difficulty: 0.5,
  };
}

export function QuestionPreview({ q }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      {q.passage && <p className="mb-2 whitespace-pre-line rounded-lg bg-line/40 p-3 font-jp text-sm">{q.passage}</p>}
      <p className="font-jp font-medium">{q.question_text || "(chưa có nội dung câu hỏi)"}</p>
      <ul className="mt-2 space-y-1 text-sm">
        {q.options.map((o) => (
          <li key={o.key} className={`rounded-lg border px-3 py-1.5 ${o.key === q.correct_key ? "border-ok bg-ok/5" : "border-line"}`}>
            <span className="font-jp">
              <b>{o.key}.</b> {o.text}
            </span>
            {o.explain && <span className="ml-2 text-muted">· {o.explain}</span>}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-sm">
        <b>Giải thích:</b> {q.explanation}
      </p>
    </div>
  );
}

export default function QuestionForm({ lessonId, initial, onSaved, onCancel }) {
  const [q, setQ] = useState(() =>
    initial
      ? { ...initial, passage: initial.passage || "", options: KEYS.map((k) => initial.options.find((o) => o.key === k) || { key: k, text: "", explain: "" }) }
      : emptyQuestion(lessonId),
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);

  const setField = (k) => (e) => setQ((x) => ({ ...x, [k]: e.target.value }));
  const setOption = (key, field) => (e) =>
    setQ((x) => ({ ...x, options: x.options.map((o) => (o.key === key ? { ...o, [field]: e.target.value } : o)) }));

  function problem() {
    if (!q.question_text.trim()) return "Chưa nhập nội dung câu hỏi";
    for (const o of q.options) {
      if (!o.text.trim()) return `Phương án ${o.key} chưa có nội dung`;
      if (!o.explain.trim()) return `Phương án ${o.key} chưa có giải thích (BR12)`;
    }
    if (!q.explanation.trim()) return "Chưa có giải thích tổng (BR12)";
    return "";
  }

  async function save(e) {
    e.preventDefault();
    const p = problem();
    setError(p);
    if (p) return;
    setBusy(true);
    try {
      const body = {
        lesson_id: q.lesson_id,
        skill: q.skill,
        jlpt_type: q.jlpt_type || "multiple_choice",
        difficulty: Number(q.difficulty) || 0.5,
        question_text: q.question_text.trim(),
        passage: q.passage?.trim() || null,
        options: q.options.map((o) => ({ key: o.key, text: o.text.trim(), explain: o.explain.trim() })),
        correct_key: q.correct_key,
        explanation: q.explanation.trim(),
      };
      const saved = initial?.id
        ? await api.put(`/admin/content/questions/${initial.id}`, body)
        : await api.post("/admin/content/questions", body);
      onSaved?.(saved);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="rounded-2xl border border-brand/40 bg-surface p-5">
      <h3 className="font-semibold">{initial?.id ? `Sửa câu ${initial.code}` : "Câu hỏi mới"}</h3>
      <Notice error={error} />
      <div className="mt-3 grid gap-3 md:grid-cols-4">
        <label className="text-sm">
          Kỹ năng
          <select className={inputCls} value={q.skill} onChange={setField("skill")}>
            {Object.entries(SKILLS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          Độ khó (0 - 1)
          <input type="number" step="0.1" min="0" max="1" className={inputCls} value={q.difficulty} onChange={setField("difficulty")} />
        </label>
        <label className="text-sm md:col-span-4">
          Câu hỏi
          <input className={`${inputCls} font-jp`} placeholder="わたし（　）がくせいです。" value={q.question_text} onChange={setField("question_text")} />
        </label>
        <label className="text-sm md:col-span-4">
          Đoạn văn (nếu là câu đọc hiểu)
          <textarea rows={2} className={`${inputCls} font-jp`} value={q.passage} onChange={setField("passage")} />
        </label>
      </div>

      <p className="mt-4 text-sm font-medium">Phương án (chọn ô tròn ở đáp án đúng)</p>
      <div className="mt-2 space-y-2">
        {q.options.map((o) => (
          <div key={o.key} className="grid items-center gap-2 md:grid-cols-[2rem_1fr_2fr]">
            <label className="flex items-center gap-1 text-sm font-semibold">
              <input type="radio" name="correct" checked={q.correct_key === o.key} onChange={() => setQ((x) => ({ ...x, correct_key: o.key }))} className="accent-brand" />
              {o.key}
            </label>
            <input className={`${inputCls} font-jp`} placeholder="Nội dung phương án" value={o.text} onChange={setOption(o.key, "text")} />
            <input
              className={inputCls}
              placeholder={o.key === q.correct_key ? "Vì sao đúng" : "Vì sao sai"}
              value={o.explain}
              onChange={setOption(o.key, "explain")}
            />
          </div>
        ))}
      </div>
      <label className="mt-3 block text-sm">
        Giải thích tổng
        <textarea rows={2} className={inputCls} value={q.explanation} onChange={setField("explanation")} />
      </label>

      {preview && (
        <div className="mt-4">
          <p className="mb-1 text-xs text-muted">Xem trước</p>
          <QuestionPreview q={q} />
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <button className={btnCls} disabled={busy}>
          {busy ? "Đang lưu..." : "Lưu câu hỏi"}
        </button>
        <button type="button" className={btnGhostCls} onClick={() => setPreview((p) => !p)}>
          {preview ? "Ẩn xem trước" : "Xem trước"}
        </button>
        {onCancel && (
          <button type="button" className={btnGhostCls} onClick={onCancel}>
            Huỷ
          </button>
        )}
      </div>
    </form>
  );
}
