// Thành phần dùng chung cho các trang quản trị nội dung. Phụ trách: Long.
import { NavLink, useLocation } from "react-router-dom";
import BackBar, { Crumb } from "../../components/BackButton";
import { useAuth } from "../../auth/AuthContext";

export const STATUS = {
  draft: { label: "Nháp", cls: "bg-line text-ink" },
  pending_review: { label: "Chờ duyệt", cls: "bg-n3/15 text-n3" },
  needs_changes: { label: "Cần sửa", cls: "bg-n1/15 text-n1" },
  approved: { label: "Đã duyệt", cls: "bg-n4/15 text-n4" },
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
    canManageSystem: role === "sysadmin" || role === "superadmin",
    isSuper: role === "superadmin",
    userId: user?.id,
  };
}

const LINKS = [
  { to: "/admin", label: "Tổng quan", end: true },
  { to: "/admin/bai-hoc", label: "Bài học" },
  { to: "/admin/cau-hoi", label: "Ngân hàng câu hỏi" },
  { to: "/admin/tro-ly", label: "Trợ lý soạn bài" },
  { to: "/admin/kiem-duyet", label: "Kiểm duyệt" },
  { to: "/admin/bao-loi", label: "Phiếu báo lỗi" },
  { to: "/admin/lo-trinh", label: "Lộ trình" },
  { to: "/admin/nguoi-dung", label: "Người dùng" },
  { to: "/admin/thong-ke", label: "Thống kê" },
  { to: "/admin/ai", label: "AI" },
];

// backTo: trang cha của trang này. Mặc định: trang con về /admin, trang /admin về trang chủ.
export default function AdminShell({ title, actions, children, backTo }) {
  const { pathname } = useLocation();
  const isHome = pathname === "/admin";
  return (
    <section className="mx-auto max-w-6xl p-6">
      <BackBar to={backTo ?? (isHome ? undefined : "/admin")} className="mb-4">
        {!isHome && (
          <Crumb>
            <NavLink to="/admin" end className="hover:text-brand">
              Quản trị
            </NavLink>
          </Crumb>
        )}
        <Crumb last>{title}</Crumb>
      </BackBar>
      <nav className="mb-4 flex flex-wrap gap-1 border-b border-line">
        {LINKS.map((l) => (
          <NavLink
            key={l.to}
            to={l.to}
            end={l.end}
            className={({ isActive }) =>
              `-mb-px border-b-2 px-3 py-2.5 text-sm transition-colors duration-150 ${isActive ? "border-brand font-semibold text-ink" : "border-transparent text-muted hover:text-ink"}`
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

export function NeedRole({ text = "Trang này dành cho Quản trị hệ thống và Super Admin." }) {
  return <p className="rounded-xl border border-line bg-surface-2 px-4 py-6 text-center text-muted">{text}</p>;
}

export const inputCls = "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-brand";
export const btnCls = "rounded-lg bg-brand px-4 py-2 text-sm font-medium text-on-brand transition-[transform,opacity] duration-150 hover:opacity-90 active:scale-[0.97] disabled:opacity-50";
export const btnGhostCls = "rounded-lg border border-line bg-surface px-4 py-2 text-sm transition-[transform,border-color] duration-150 hover:border-brand active:scale-[0.97] disabled:opacity-50";
