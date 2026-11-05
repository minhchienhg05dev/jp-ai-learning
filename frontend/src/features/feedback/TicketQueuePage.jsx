// Xử lý phiếu báo lỗi (UC30, FR-50): hàng chờ theo mức độ, phản hồi học viên, tạm ẩn nội dung sai nghiêm trọng.
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, Clock, EyeOff, Users } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";
import { refresh, useApi } from "../../lib/cache";
import { toast } from "../../lib/toast";
import AdminShell, { btnCls, btnGhostCls, inputCls } from "../admin_content/adminUi";

const FILTERS = [
  ["open", "Đang mở"],
  ["fixed", "Đã sửa"],
  ["not_an_issue", "Không phải lỗi"],
];
const STATUS_NAME = { new: "Mới", in_progress: "Đang xử lý", fixed: "Đã sửa", not_an_issue: "Không phải lỗi" };

function hoursLeft(due) {
  return Math.round((new Date(due) - Date.now()) / 36e5);
}

function Ticket({ t, onSaved }) {
  const [response, setResponse] = useState(t.response || "");
  const [busy, setBusy] = useState(false);
  const act = async (body, msg) => {
    setBusy(true);
    try {
      const r = await api.put(`/admin/feedback/${t.id}`, { response, ...body });
      toast(r.content_hidden ? `${msg}. Nội dung đã tạm ẩn` : msg);
      onSaved();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };
  const left = t.due_at ? hoursLeft(t.due_at) : null;
  const link = t.entity_type === "lesson" ? `/admin/bai-hoc/${t.entity_id}` : t.entity_type === "question" ? "/admin/cau-hoi" : null;
  return (
    <motion.li layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 30 }} className={`panel p-4 ${t.severity === "critical" ? "border-err/50" : ""}`}>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {t.severity === "critical" && (
          <span className="inline-flex items-center gap-1 rounded-md bg-err px-1.5 py-0.5 font-bold text-white">
            <AlertTriangle size={12} /> Nghiêm trọng
          </span>
        )}
        <span className="rounded-md bg-surface-2 px-1.5 py-0.5 font-medium">{t.issue_name}</span>
        <span className="rounded-md bg-surface-2 px-1.5 py-0.5">{STATUS_NAME[t.status]}</span>
        {t.report_count > 1 && (
          <span className="inline-flex items-center gap-1 rounded-md bg-brand-soft px-1.5 py-0.5 font-semibold text-brand">
            <Users size={12} /> {t.report_count} người báo
          </span>
        )}
        {left != null && t.status !== "fixed" && t.status !== "not_an_issue" && (
          <span className={`inline-flex items-center gap-1 ${left < 12 ? "font-bold text-err" : "text-muted"}`}>
            <Clock size={12} /> {left > 0 ? `còn ${left} giờ` : `quá hạn ${-left} giờ`}
          </span>
        )}
        <span className="ml-auto text-muted">{new Date(t.created_at).toLocaleString("vi-VN")}</span>
      </div>
      <p className="mt-2 text-sm text-muted">
        {t.entity_type === "lesson" ? "Bài học" : t.entity_type === "question" ? "Câu hỏi" : t.entity_type === "ai_explanation" ? "Giải thích AI" : "Khác"}
        {t.entity_title && (
          <>
            : {link ? <Link to={link} className="font-medium text-ink underline">{t.entity_title}</Link> : <span className="font-medium text-ink">{t.entity_title}</span>}
          </>
        )}
      </p>
      <p className="mt-1">{t.description}</p>
      <textarea className={`${inputCls} mt-3`} rows={2} placeholder="Phản hồi gửi học viên..." value={response} onChange={(e) => setResponse(e.target.value)} />
      <div className="mt-2 flex flex-wrap gap-2">
        {t.status === "new" && (
          <button className={btnGhostCls} disabled={busy} onClick={() => act({ status: "in_progress" }, "Đã nhận xử lý")}>
            Nhận xử lý
          </button>
        )}
        <button className={btnCls} disabled={busy || !response.trim()} onClick={() => act({ status: "fixed" }, "Đã đánh dấu đã sửa")}>
          Đã sửa
        </button>
        <button className={btnGhostCls} disabled={busy || !response.trim()} onClick={() => act({ status: "not_an_issue" }, "Đã đóng phiếu")}>
          Không phải lỗi
        </button>
        {["lesson", "question"].includes(t.entity_type) && t.entity_id && (
          <button className={`${btnGhostCls} inline-flex items-center gap-1 text-err`} disabled={busy} onClick={() => act({ status: "in_progress", hide_content: true }, "Đã nhận xử lý")}>
            <EyeOff size={14} /> Tạm ẩn nội dung
          </button>
        )}
      </div>
    </motion.li>
  );
}

export default function TicketQueuePage() {
  const [filter, setFilter] = useState("open");
  const { data, error, loading } = useApi(`/admin/feedback?status=${filter}`);
  const reload = () => refresh("/admin/feedback");
  return (
    <AdminShell title="Phiếu báo lỗi">
      <div className="mb-4 flex gap-2">
        {FILTERS.map(([k, label]) => (
          <button key={k} onClick={() => setFilter(k)} className={`rounded-full border px-3 py-1.5 text-sm ${filter === k ? "border-brand bg-brand-soft font-semibold text-brand" : "border-line"}`}>
            {label}
          </button>
        ))}
      </div>
      {loading && <div className="skeleton h-32" />}
      {error && <p className="text-err">{error}</p>}
      {data && data.length === 0 && <p className="panel p-6 text-center text-muted">Không có phiếu nào.</p>}
      <ul className="space-y-3">
        <AnimatePresence>
          {data?.map((t) => (
            <Ticket key={t.id} t={t} onSaved={reload} />
          ))}
        </AnimatePresence>
      </ul>
    </AdminShell>
  );
}
