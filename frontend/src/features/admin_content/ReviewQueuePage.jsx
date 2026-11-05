// Kiểm duyệt và xuất bản (UC25) - Phụ trách: Long - Đợt 1
// Nguyên tắc bốn mắt (BR13): không duyệt được nội dung do chính mình soạn.
import { useCallback, useEffect, useState } from "react";
import { api } from "../../lib/api";
import AdminShell, { Notice, StatusBadge, btnCls, btnGhostCls, inputCls, useRoles } from "./adminUi";
import LessonPreview from "./LessonPreview";
import { QuestionPreview } from "./QuestionForm";

const DECISIONS = {
  approve: "Đã duyệt",
  request_changes: "Yêu cầu sửa",
  reject: "Từ chối",
};

function ReviewPanel({ item, onDone }) {
  const { canReview, userId } = useRoles();
  const [detail, setDetail] = useState(null);
  const [history, setHistory] = useState([]);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      if (item.entity_type === "lesson") {
        const lesson = await api.get(`/admin/content/lessons/${item.id}`);
        setDetail(lesson);
        setHistory(lesson.reviews);
      } else {
        const [q] = (await api.get(`/admin/content/questions?q=${encodeURIComponent(item.code)}`)).filter((x) => x.id === item.id);
        setDetail(q);
        setHistory(await api.get(`/admin/content/reviews/history?entity_type=question&entity_id=${item.id}`));
      }
    } catch (e) {
      setError(e.message);
    }
  }, [item]);

  useEffect(() => {
    load();
  }, [load]);

  const own = detail && detail.created_by === userId;

  async function decide(decision) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api.post("/admin/content/reviews", { entity_type: item.entity_type, entity_id: item.id, decision, comment: comment.trim() || null });
      setMessage(`${DECISIONS[decision]}.`);
      setComment("");
      await load();
      onDone();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function publish() {
    setBusy(true);
    setError("");
    try {
      const path =
        item.entity_type === "lesson" ? `/admin/content/lessons/${item.id}/publish` : `/admin/content/questions/${item.id}/publish`;
      const res = await api.post(path);
      setMessage(
        item.entity_type === "lesson"
          ? `Đã xuất bản bài và ${res.published_questions} câu hỏi. Học viên đã thấy bài mới trong lộ trình.`
          : "Đã xuất bản câu hỏi.",
      );
      await load();
      onDone();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (!detail) return <div className="rounded-2xl border border-line bg-surface p-5">{error ? <Notice error={error} /> : "Đang tải..."}</div>;

  return (
    <div className="rounded-2xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-sm text-muted">{detail.code}</span>
        <StatusBadge status={detail.status} />
        {item.created_by_name && <span className="text-sm text-muted">Người soạn: {item.created_by_name}</span>}
      </div>
      {item.entity_type === "lesson" && <h2 className="mt-1 text-xl font-semibold">{detail.title}</h2>}
      <div className="mt-3">
        <Notice error={error} message={message} />
      </div>

      {canReview && detail.status === "pending_review" && (
        <div className="mb-5 rounded-xl bg-line/30 p-4">
          {own ? (
            <p className="text-sm text-err">Bạn là người soạn nội dung này nên không thể duyệt (nguyên tắc bốn mắt). Nhờ kiểm duyệt viên khác.</p>
          ) : (
            <>
              <textarea
                rows={2}
                className={inputCls}
                placeholder="Nhận xét cho người soạn (bắt buộc khi Yêu cầu sửa hoặc Từ chối)"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />
              <div className="mt-3 flex flex-wrap gap-2">
                <button className={btnCls} disabled={busy} onClick={() => decide("approve")}>
                  ✓ Duyệt
                </button>
                <button className={btnGhostCls} disabled={busy} onClick={() => decide("request_changes")}>
                  Yêu cầu sửa
                </button>
                <button className={`${btnGhostCls} text-err`} disabled={busy} onClick={() => decide("reject")}>
                  Từ chối
                </button>
              </div>
            </>
          )}
        </div>
      )}
      {canReview && detail.status === "approved" && (
        <div className="mb-5 rounded-xl bg-ok/5 p-4">
          <p className="text-sm">Nội dung đã được duyệt. Xuất bản để học viên thấy.</p>
          <button className={`${btnCls} mt-3`} disabled={busy} onClick={publish}>
            Xuất bản
          </button>
        </div>
      )}

      {item.entity_type === "lesson" ? <LessonPreview lesson={detail} /> : <QuestionPreview q={detail} />}

      {history.length > 0 && (
        <div className="mt-6">
          <h3 className="font-semibold">Lịch sử duyệt</h3>
          <ul className="mt-2 space-y-1 text-sm">
            {history.map((h, i) => (
              <li key={i}>
                <b>{DECISIONS[h.decision]}</b> · {h.reviewer_name || "kiểm duyệt viên"} · {h.created_at.slice(0, 16).replace("T", " ")}
                {h.comment && <span className="text-muted"> · {h.comment}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default function ReviewQueuePage() {
  const { canReview } = useRoles();
  const [queue, setQueue] = useState(null);
  const [approved, setApproved] = useState([]);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    api.get("/admin/content/reviews/queue").then(setQueue).catch((e) => setError(e.message));
    api
      .get("/admin/content/lessons?status=approved")
      .then((rows) => setApproved(rows.map((l) => ({ entity_type: "lesson", id: l.id, code: l.code, title: l.title, created_by_name: l.created_by_name }))))
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const Item = ({ it }) => (
    <button
      onClick={() => setSelected(it)}
      className={`w-full rounded-xl border p-3 text-left text-sm ${selected?.id === it.id ? "border-brand bg-brand-soft" : "border-line bg-surface hover:border-brand"}`}
    >
      <p className="text-xs text-muted">
        {it.entity_type === "lesson" ? "Bài học" : `Câu hỏi${it.lesson_code ? ` · ${it.lesson_code}` : ""}`} · {it.code}
      </p>
      <p className="line-clamp-2 font-medium">{it.title}</p>
      {it.created_by_name && <p className="text-xs text-muted">{it.created_by_name}</p>}
      {it.question_count != null && <p className="text-xs text-muted">kèm {it.question_count} câu hỏi</p>}
    </button>
  );

  return (
    <AdminShell title="Kiểm duyệt và xuất bản">
      {!canReview && <p className="mb-3 text-sm text-muted">Bạn đang xem ở chế độ chỉ đọc. Chỉ kiểm duyệt viên mới duyệt và xuất bản được.</p>}
      <Notice error={error} />
      <div className="grid gap-4 md:grid-cols-[18rem_1fr]">
        <div className="space-y-4">
          <div>
            <h2 className="mb-2 text-sm font-semibold text-muted">Chờ duyệt ({queue?.length ?? 0})</h2>
            <div className="space-y-2">
              {queue?.map((it) => <Item key={it.id} it={it} />)}
              {queue && queue.length === 0 && <p className="text-sm text-muted">Không có nội dung chờ duyệt.</p>}
            </div>
          </div>
          <div>
            <h2 className="mb-2 text-sm font-semibold text-muted">Đã duyệt, chờ xuất bản ({approved.length})</h2>
            <div className="space-y-2">
              {approved.map((it) => (
                <Item key={it.id} it={it} />
              ))}
            </div>
          </div>
        </div>
        <div>{selected ? <ReviewPanel key={selected.id} item={selected} onDone={load} /> : <p className="text-muted">Chọn một mục bên trái để xem và duyệt.</p>}</div>
      </div>
    </AdminShell>
  );
}
