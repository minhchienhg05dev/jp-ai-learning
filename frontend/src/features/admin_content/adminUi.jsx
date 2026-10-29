// Thành phần dùng chung cho các trang quản trị nội dung. Phụ trách: Long.
import { NavLink } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";

export const STATUS = {
  draft: { label: "Nháp", cls: "bg-line text-ink" },
  pending_review: { label: "Chờ duyệt", cls: "bg-amber-100 text-amber-800" },
  needs_changes: { label: "Cần sửa", cls: "bg-orange-100 text-orange-800" },
  approved: { label: "Đã duyệt", cls: "bg-sky-100 text-sky-800" },
  published: { label: "Đã xuất bản", cls: "bg-ok/10 text-ok" },
  hidden: { label: "Đã ẩn", cls: "bg-line text-muted" },
  rejected: { label: "Từ chối", cls: "bg-err/10 text-err" },
  archived: { label: "Lưu trữ", cls: "bg-line text-muted" },
};

export const EDITABLE = ["draft", "needs_changes"];
export const SKILLS = { vocabulary: "Từ vựng", grammar: "Ngữ pháp", kanji: "Kanji", listening: "Nghe", reading: "Đọc" };

export function StatusBadge({ status }) {
  const s = STATUS[status] || { label: status, cls: "bg-line" };
  return <span className={`rounded px-2 py-0.5 text-xs font-medium ${s.cls}`}>{s.label}</span>;
}

export function useRoles() {
  const { user } = useAuth();
  const role = user?.role;
  return {
    role,
    canEdit: role === "editor" || role === "superadmin",
    canReview: role === "moderator" || role === "superadmin",
    userId: user?.id,
  };
}

const LINKS = [
  { to: "/admin", label: "Tổng quan", end: true },
  { to: "/admin/bai-hoc", label: "Bài học" },
  { to: "/admin/cau-hoi", label: "Ngân hàng câu hỏi" },
  { to: "/admin/kiem-duyet", label: "Kiểm duyệt" },
];

export default function AdminShell({ title, actions, children }) {
  return (
    <section className="mx-auto max-w-6xl p-6">
      <nav className="mb-4 flex flex-wrap gap-1 border-b border-line">
        {LINKS.map((l) => (
          <NavLink
            key={l.to}
            to={l.to}
            end={l.end}
            className={({ isActive }) =>
              `-mb-px border-b-2 px-3 py-2 text-sm ${isActive ? "border-brand font-medium text-brand" : "border-transparent text-muted hover:text-ink"}`
            }
          >
            {l.label}
          </NavLink>
        ))}
      </nav>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{title}</h1>
        {actions}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function Notice({ error, message }) {
  if (error) return <p className="mb-3 rounded-lg bg-err/5 px-3 py-2 text-sm text-err">{error}</p>;
  if (message) return <p className="mb-3 rounded-lg bg-ok/5 px-3 py-2 text-sm text-ok">{message}</p>;
  return null;
}

export const inputCls = "w-full rounded-lg border border-line px-3 py-2 text-sm outline-none focus:border-brand";
export const btnCls = "rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50";
export const btnGhostCls = "rounded-lg border border-line bg-white px-4 py-2 text-sm hover:border-brand disabled:opacity-50";
