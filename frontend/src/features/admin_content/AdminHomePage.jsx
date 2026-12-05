// Trang quản trị nội dung (UC23, UC25, UC26) - Phụ trách: Long - Đợt 1
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";
import AdminShell, { STATUS, useRoles } from "./adminUi";

function Counts({ title, data }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-5">
      <h2 className="font-semibold">{title}</h2>
      <ul className="mt-3 grid grid-cols-2 gap-2 text-sm">
        {Object.entries(STATUS).map(([key, s]) => (
          <li key={key} className="flex justify-between rounded-lg bg-line/30 px-3 py-1.5">
            <span>{s.label}</span>
            <span className="font-semibold">{data?.[key] || 0}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function AdminHomePage() {
  const { role, canEdit, canReview } = useRoles();
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/admin/content/summary").then(setSummary).catch((e) => setError(e.message));
  }, []);

  const pending = (summary?.lessons?.pending_review || 0) + (summary?.questions?.pending_review || 0);
  return (
    <AdminShell title="Quản trị nội dung">
      <p className="text-sm text-muted">
        Vai trò của bạn: <span className="font-medium text-ink">{role}</span>
      </p>
      {error && <p className="mt-3 text-err">{error}</p>}
      <div className="mt-4 flex flex-wrap gap-3">
        {canEdit && (
          <Link to="/admin/bai-hoc?moi=1" className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-on-brand">
            + Tạo bài mới
          </Link>
        )}
        {canEdit && (
          <Link to="/admin/nhap-excel" className="rounded-lg border border-line bg-surface px-4 py-2 text-sm">
            Nhập từ Excel
          </Link>
        )}
        {canEdit && (
          <Link to="/admin/cau-hoi" className="rounded-lg border border-line bg-surface px-4 py-2 text-sm">
            Ngân hàng câu hỏi
          </Link>
        )}
        {canReview && (
          <Link to="/admin/kiem-duyet" className="rounded-lg border border-line bg-surface px-4 py-2 text-sm">
            Kiểm duyệt {pending > 0 && <span className="ml-1 rounded-full bg-brand px-2 text-xs text-on-brand">{pending}</span>}
          </Link>
        )}
      </div>
      {summary && (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <Counts title="Bài học" data={summary.lessons} />
          <Counts title="Câu hỏi" data={summary.questions} />
        </div>
      )}
    </AdminShell>
  );
}
