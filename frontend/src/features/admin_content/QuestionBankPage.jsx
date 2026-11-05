// Ngân hàng câu hỏi (UC26) - Phụ trách: Long - Đợt 1
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";
import AdminShell, { EDITABLE, Notice, SKILLS, StatusBadge, btnCls, inputCls, useRoles } from "./adminUi";
import QuestionForm, { QuestionPreview } from "./QuestionForm";

export default function QuestionBankPage() {
  const { canEdit } = useRoles();
  const [lessons, setLessons] = useState([]);
  const [filters, setFilters] = useState({ lesson_id: "", skill: "", status: "", q: "" });
  const [questions, setQuestions] = useState(null);
  const [editing, setEditing] = useState(null);
  const [open, setOpen] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    const query = new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString();
    api
      .get(`/admin/content/questions${query ? `?${query}` : ""}`)
      .then(setQuestions)
      .catch((e) => setError(e.message));
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    api.get("/admin/content/lessons").then(setLessons).catch(() => {});
  }, []);

  const set = (k) => (e) => setFilters((f) => ({ ...f, [k]: e.target.value }));
  const lessonCode = Object.fromEntries(lessons.map((l) => [l.id, l.code]));

  return (
    <AdminShell
      title="Ngân hàng câu hỏi"
      actions={
        canEdit &&
        editing !== "new" && (
          <button className={btnCls} onClick={() => setEditing("new")} disabled={!filters.lesson_id} title={filters.lesson_id ? "" : "Chọn bài trước"}>
            + Câu hỏi mới
          </button>
        )
      }
    >
      <div className="mb-4 grid gap-2 md:grid-cols-4">
        <select className={inputCls} value={filters.lesson_id} onChange={set("lesson_id")}>
          <option value="">Mọi bài</option>
          {lessons.map((l) => (
            <option key={l.id} value={l.id}>
              {l.code} · {l.title}
            </option>
          ))}
        </select>
        <select className={inputCls} value={filters.skill} onChange={set("skill")}>
          <option value="">Mọi kỹ năng</option>
          {Object.entries(SKILLS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select className={inputCls} value={filters.status} onChange={set("status")}>
          <option value="">Mọi trạng thái</option>
          <option value="draft">Nháp</option>
          <option value="pending_review">Chờ duyệt</option>
          <option value="needs_changes">Cần sửa</option>
          <option value="approved">Đã duyệt</option>
          <option value="published">Đã xuất bản</option>
          <option value="archived">Lưu trữ</option>
        </select>
        <input className={inputCls} placeholder="Tìm theo nội dung hoặc mã" value={filters.q} onChange={set("q")} />
      </div>
      {canEdit && !filters.lesson_id && <p className="mb-3 text-sm text-muted">Chọn một bài ở ô đầu tiên để thêm câu hỏi cho bài đó.</p>}
      <Notice error={error} />
      {editing === "new" && (
        <div className="mb-4">
          <QuestionForm lessonId={filters.lesson_id} onSaved={() => (setEditing(null), load())} onCancel={() => setEditing(null)} />
        </div>
      )}
      {!questions ? (
        <p className="text-muted">Đang tải...</p>
      ) : (
        <div className="rounded-2xl border border-line bg-surface">
          {questions.map((q) => (
            <div key={q.id} className="border-b border-line p-4 last:border-b-0">
              {editing?.id === q.id ? (
                <QuestionForm lessonId={q.lesson_id} initial={q} onSaved={() => (setEditing(null), load())} onCancel={() => setEditing(null)} />
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-mono text-xs text-muted">{q.code}</span>
                    <StatusBadge status={q.status} />
                    <span className="text-xs text-muted">
                      {SKILLS[q.skill]} ·{" "}
                      {q.lesson_id && (
                        <Link to={`/admin/bai-hoc/${q.lesson_id}`} className="hover:text-brand">
                          {lessonCode[q.lesson_id] || "bài"}
                        </Link>
                      )}
                    </span>
                    <button className="ml-auto text-xs text-muted underline" onClick={() => setOpen(open === q.id ? null : q.id)}>
                      {open === q.id ? "Thu gọn" : "Xem"}
                    </button>
                    {canEdit && EDITABLE.includes(q.status) && (
                      <button className="text-xs text-brand underline" onClick={() => setEditing(q)}>
                        Sửa
                      </button>
                    )}
                  </div>
                  <p className="mt-1 font-jp">{q.question_text}</p>
                  {open === q.id && (
                    <div className="mt-2">
                      <QuestionPreview q={q} />
                    </div>
                  )}
                </>
              )}
            </div>
          ))}
          {questions.length === 0 && <p className="p-6 text-center text-muted">Không có câu hỏi nào.</p>}
        </div>
      )}
    </AdminShell>
  );
}
