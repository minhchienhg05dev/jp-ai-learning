// Danh sách bài học và tạo bài mới (UC23) - Phụ trách: Long - Đợt 1
import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../../lib/api";
import AdminShell, { Notice, StatusBadge, btnCls, btnGhostCls, inputCls, useRoles } from "./adminUi";

function CreateForm({ milestones, onCancel }) {
  const navigate = useNavigate();
  const [form, setForm] = useState({ code: "", title: "", level: "N5", milestone_id: "", order_no: 1, description: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = { ...form, code: form.code.trim().toUpperCase(), order_no: Number(form.order_no) || 1, milestone_id: form.milestone_id || null };
      const lesson = await api.post("/admin/content/lessons", body);
      navigate(`/admin/bai-hoc/${lesson.id}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mb-6 rounded-2xl border border-line bg-surface p-5">
      <h2 className="font-semibold">Tạo bài mới</h2>
      <Notice error={error} />
      <div className="mt-3 grid gap-3 md:grid-cols-3">
        <label className="text-sm">
          Mã bài
          <input className={inputCls} placeholder="N5_L06" value={form.code} onChange={set("code")} required />
        </label>
        <label className="text-sm md:col-span-2">
          Tên bài
          <input className={inputCls} placeholder="Bài 6 - Đi mua sắm" value={form.title} onChange={set("title")} required />
        </label>
        <label className="text-sm">
          Cấp độ
          <select className={inputCls} value={form.level} onChange={set("level")}>
            {["N5", "N4", "N3", "N2", "N1"].map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          Chặng
          <select className={inputCls} value={form.milestone_id} onChange={set("milestone_id")}>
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
          <input type="number" min="1" className={inputCls} value={form.order_no} onChange={set("order_no")} />
        </label>
        <label className="text-sm md:col-span-3">
          Mô tả ngắn
          <input className={inputCls} value={form.description} onChange={set("description")} />
        </label>
      </div>
      <div className="mt-4 flex gap-2">
        <button className={btnCls} disabled={busy}>
          {busy ? "Đang tạo..." : "Tạo bài nháp"}
        </button>
        <button type="button" className={btnGhostCls} onClick={onCancel}>
          Huỷ
        </button>
      </div>
    </form>
  );
}

export default function LessonListPage() {
  const { canEdit } = useRoles();
  const [params, setParams] = useSearchParams();
  const [lessons, setLessons] = useState(null);
  const [milestones, setMilestones] = useState([]);
  const [error, setError] = useState("");
  const status = params.get("status") || "";
  const creating = params.get("moi") === "1";

  useEffect(() => {
    api
      .get(`/admin/content/lessons${status ? `?status=${status}` : ""}`)
      .then(setLessons)
      .catch((e) => setError(e.message));
  }, [status]);

  useEffect(() => {
    api.get("/admin/content/milestones").then(setMilestones).catch(() => {});
  }, []);

  const msName = Object.fromEntries(milestones.map((m) => [m.id, `${m.roadmap_code} · ${m.title}`]));
  return (
    <AdminShell
      title="Bài học"
      actions={
        canEdit &&
        !creating && (
          <button className={btnCls} onClick={() => setParams({ moi: "1" })}>
            + Tạo bài mới
          </button>
        )
      }
    >
      {creating && canEdit && <CreateForm milestones={milestones} onCancel={() => setParams({})} />}
      <div className="mb-3 flex items-center gap-2 text-sm">
        Lọc:
        <select className="rounded-lg border border-line px-2 py-1" value={status} onChange={(e) => setParams(e.target.value ? { status: e.target.value } : {})}>
          <option value="">Tất cả</option>
          <option value="draft">Nháp</option>
          <option value="pending_review">Chờ duyệt</option>
          <option value="needs_changes">Cần sửa</option>
          <option value="approved">Đã duyệt</option>
          <option value="published">Đã xuất bản</option>
          <option value="hidden">Đã ẩn</option>
        </select>
      </div>
      <Notice error={error} />
      {!lessons ? (
        <p className="text-muted">Đang tải...</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
          <table className="w-full text-sm">
            <thead className="bg-line/30 text-left text-muted">
              <tr>
                <th className="px-4 py-2">Mã</th>
                <th className="px-4 py-2">Tên bài</th>
                <th className="px-4 py-2">Chặng</th>
                <th className="px-4 py-2">Nội dung</th>
                <th className="px-4 py-2">Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {lessons.map((l) => (
                <tr key={l.id} className="border-t border-line">
                  <td className="px-4 py-2 font-mono text-xs">{l.code}</td>
                  <td className="px-4 py-2">
                    <Link to={`/admin/bai-hoc/${l.id}`} className="font-medium hover:text-brand">
                      {l.title}
                    </Link>
                    {l.created_by_name && <p className="text-xs text-muted">Người soạn: {l.created_by_name}</p>}
                  </td>
                  <td className="px-4 py-2 text-muted">{msName[l.milestone_id] || "Chưa gán"}</td>
                  <td className="px-4 py-2 text-muted">
                    {l.counts.vocabulary} từ · {l.counts.kanji} Kanji · {l.counts.grammar} ngữ pháp · {l.counts.questions} câu hỏi
                  </td>
                  <td className="px-4 py-2">
                    <StatusBadge status={l.status} />
                  </td>
                </tr>
              ))}
              {lessons.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-muted">
                    Chưa có bài nào.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </AdminShell>
  );
}
