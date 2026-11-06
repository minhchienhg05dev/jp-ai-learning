// Quản lý người dùng (UC28): tìm, lọc; xem chi tiết; khoá kèm lý do / mở khoá; đổi vai trò (Super Admin).
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, Flame, History, Lock, Search, ShieldCheck, Unlock, X } from "lucide-react";
import { useEffect, useState } from "react";
import { CountUp } from "../../components/fx";
import { api } from "../../lib/api";
import { refresh, useApi } from "../../lib/cache";
import { toast } from "../../lib/toast";
import AdminShell, { NeedRole, btnCls, btnGhostCls, inputCls, useRoles } from "../admin_content/adminUi";
import { PageState } from "../learning/LessonShell";

const STATUS = {
  active: { label: "Hoạt động", cls: "bg-ok/10 text-ok" },
  locked: { label: "Bị khoá", cls: "bg-err/10 text-err" },
  delete_requested: { label: "Chờ xoá", cls: "bg-n3/15 text-n3" },
};
const ROLE_TONE = { learner: "var(--n5)", editor: "var(--n4)", moderator: "var(--n2)", sysadmin: "var(--n3)", superadmin: "var(--n1)" };
const ACTION = { lock: "Khoá tài khoản", unlock: "Mở khoá", role: "Đổi vai trò" };
const TABS = [
  ["", "Tất cả", "all"],
  ["active", "Hoạt động", "active"],
  ["locked", "Bị khoá", "locked"],
  ["delete_requested", "Chờ xoá", "delete_requested"],
];
const dateVi = (s) => (s ? new Date(String(s).length === 10 ? `${s}T00:00:00` : s).toLocaleDateString("vi-VN") : "-");

function Avatar({ name, role, size = "size-9" }) {
  return (
    <span className={`grid ${size} shrink-0 place-items-center rounded-full font-black text-white`} style={{ background: ROLE_TONE[role] || "var(--brand)" }}>
      {(name || "?").trim().slice(0, 1).toUpperCase()}
    </span>
  );
}

function useDebounced(v, ms = 300) {
  const [d, setD] = useState(v);
  useEffect(() => {
    const t = setTimeout(() => setD(v), ms);
    return () => clearTimeout(t);
  }, [v, ms]);
  return d;
}

export default function UserManagementPage() {
  const { canManageSystem } = useRoles();
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState(null);
  const query = useDebounced(q);
  useEffect(() => setPage(1), [query, role, status]);

  const qs = new URLSearchParams({ page, size: 15, ...(query && { q: query }), ...(role && { role }), ...(status && { status }) });
  const { data, error, loading } = useApi(canManageSystem ? `/admin/users?${qs}` : null);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.size)) : 1;

  return (
    <AdminShell title="Quản lý người dùng">
      {!canManageSystem ? (
        <NeedRole />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <div className="flex gap-1 rounded-full bg-surface-2 p-1">
              {TABS.map(([key, label, count]) => (
                <button key={key} onClick={() => setStatus(key)} className={`relative rounded-full px-3 py-1 text-sm font-semibold ${status === key ? "text-on-brand" : "text-muted hover:text-ink"}`}>
                  {status === key && <motion.span layoutId="user-tab" className="absolute inset-0 rounded-full bg-brand" transition={{ type: "spring", bounce: 0, duration: 0.35 }} />}
                  <span className="relative">
                    {label} <span className="tabular-nums opacity-75">{data?.counts[count] ?? ""}</span>
                  </span>
                </button>
              ))}
            </div>
            <div className="relative ml-auto min-w-56 flex-1 sm:max-w-xs">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm tên hoặc email" className={`${inputCls} pl-9`} />
            </div>
            <select value={role} onChange={(e) => setRole(e.target.value)} className={inputCls.replace("w-full", "w-auto")}>
              <option value="">Mọi vai trò</option>
              {Object.entries(data?.roles || {}).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>

          {!data ? (
            <PageState loading={loading} error={error} />
          ) : (
            <div className="panel overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[44rem] text-sm">
                  <thead className="bg-surface-2 text-left text-xs text-muted">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Người dùng</th>
                      <th className="px-3 py-2.5 font-semibold">Vai trò</th>
                      <th className="px-3 py-2.5 font-semibold">Trạng thái</th>
                      <th className="px-3 py-2.5 font-semibold">Chuỗi</th>
                      <th className="px-3 py-2.5 font-semibold">Tham gia</th>
                      <th className="px-3 py-2.5 font-semibold">Hoạt động cuối</th>
                    </tr>
                  </thead>
                  <motion.tbody initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.03 } } }}>
                    {data.items.map((u) => (
                      <motion.tr
                        key={u.id}
                        variants={{ hidden: { opacity: 0, y: 6 }, show: { opacity: 1, y: 0 } }}
                        onClick={() => setOpenId(u.id)}
                        className={`cursor-pointer border-t border-line transition-colors hover:bg-surface-2 ${openId === u.id ? "bg-brand/5" : ""}`}
                      >
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-3">
                            <Avatar name={u.display_name} role={u.role} />
                            <div className="min-w-0">
                              <p className="truncate font-semibold">{u.display_name}</p>
                              <p className="truncate text-xs text-muted">{u.email || "(không lấy được email)"}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                            <span className="size-2 rounded-full" style={{ background: ROLE_TONE[u.role] }} /> {u.role_name}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className={`rounded px-2 py-0.5 text-xs font-medium ${STATUS[u.status].cls}`}>{STATUS[u.status].label}</span>
                        </td>
                        <td className="px-3 py-2.5 tabular-nums">
                          {u.streak > 0 ? (
                            <span className="inline-flex items-center gap-1 text-n3">
                              <Flame size={14} /> {u.streak}
                            </span>
                          ) : (
                            <span className="text-muted">-</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-muted">{dateVi(u.created_at)}</td>
                        <td className="px-3 py-2.5 text-muted">{dateVi(u.last_active)}</td>
                      </motion.tr>
                    ))}
                    {!data.items.length && (
                      <tr>
                        <td colSpan={6} className="px-4 py-10 text-center text-muted">Không có người dùng phù hợp.</td>
                      </tr>
                    )}
                  </motion.tbody>
                </table>
              </div>
              <div className="flex items-center justify-between border-t border-line px-4 py-2 text-sm text-muted">
                <span>{data.total} người dùng</span>
                <span className="flex items-center gap-2">
                  <button className="rounded p-1 hover:bg-surface-2 disabled:opacity-30" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label="Trang trước">
                    <ChevronLeft size={18} />
                  </button>
                  {page}/{pages}
                  <button className="rounded p-1 hover:bg-surface-2 disabled:opacity-30" disabled={page >= pages} onClick={() => setPage((p) => p + 1)} aria-label="Trang sau">
                    <ChevronRight size={18} />
                  </button>
                </span>
              </div>
            </div>
          )}
          <AnimatePresence>{openId && <Drawer key={openId} id={openId} onClose={() => setOpenId(null)} roles={data?.roles || {}} />}</AnimatePresence>
        </>
      )}
    </AdminShell>
  );
}

// ------------------------------------------------------------ ngăn chi tiết
function Drawer({ id, onClose, roles }) {
  const { isSuper, userId } = useRoles();
  const { data, error, loading, setData } = useApi(`/admin/users/${id}`);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmRole, setConfirmRole] = useState(null);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const act = async (path, body, msg) => {
    setBusy(true);
    try {
      const r = await api.put(`/admin/users/${id}/${path}`, body);
      setData(r);
      refresh("/admin/users?");
      toast(msg);
      setReason("");
      setConfirmRole(null);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };
  const self = data && String(data.id) === String(userId);
  const adminTarget = data && data.role !== "learner";
  const canAct = data && !self && (isSuper || !adminTarget);

  return (
    <>
      <motion.div className="fixed inset-0 z-40 bg-black/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
      <motion.aside
        className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col overflow-y-auto border-l border-line bg-surface shadow-2xl"
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ type: "spring", bounce: 0, duration: 0.35 }}
        role="dialog"
        aria-label="Chi tiết người dùng"
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-3">
          <h2 className="font-semibold">Chi tiết người dùng</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-surface-2" aria-label="Đóng">
            <X size={18} />
          </button>
        </div>
        {!data ? (
          <div className="p-5">
            <PageState loading={loading} error={error} />
          </div>
        ) : (
          <div className="space-y-5 p-5">
            <div className="flex items-center gap-4">
              <Avatar name={data.display_name} role={data.role} size="size-14 text-xl" />
              <div className="min-w-0">
                <p className="truncate text-lg font-bold">{data.display_name}</p>
                <p className="truncate text-sm text-muted">{data.email}</p>
                <p className="mt-1 flex flex-wrap gap-1.5 text-xs">
                  <span className="rounded bg-surface-2 px-2 py-0.5 font-semibold">{data.role_name}</span>
                  <span className={`rounded px-2 py-0.5 font-medium ${STATUS[data.status].cls}`}>{STATUS[data.status].label}</span>
                  {data.jlpt_goal && <span className="rounded bg-surface-2 px-2 py-0.5">Mục tiêu {data.jlpt_goal}</span>}
                </p>
              </div>
            </div>
            {data.status === "locked" && data.locked_reason && (
              <p className="rounded-lg bg-err/5 px-3 py-2 text-sm text-err">
                <Lock size={14} className="mr-1 inline" /> Lý do khoá: {data.locked_reason}
              </p>
            )}

            <div className="grid grid-cols-3 gap-2 text-center">
              {[
                ["Bài xong", data.stats.lessons_completed],
                ["Lượt kiểm tra", data.stats.attempts],
                ["Phút / 30 ngày", data.stats.minutes_30d],
                ["Ngày học / 30", data.stats.active_days_30d],
                ["Chuỗi dài nhất", data.stats.longest_streak],
                ["Lượt AI", data.stats.ai_calls],
              ].map(([label, v]) => (
                <div key={label} className="rounded-xl bg-surface-2 px-2 py-3">
                  <p className="text-xl font-black text-ink">
                    <CountUp value={v} />
                  </p>
                  <p className="text-[0.7rem] text-muted">{label}</p>
                </div>
              ))}
            </div>
            <Activity30 days={data.activity} />

            {self ? (
              <p className="rounded-lg bg-surface-2 px-3 py-2 text-sm text-muted">Đây là tài khoản của bạn; đổi thông tin ở trang Hồ sơ.</p>
            ) : !canAct ? (
              <p className="rounded-lg bg-surface-2 px-3 py-2 text-sm text-muted">Chỉ Super Admin được thao tác với tài khoản quản trị.</p>
            ) : (
              <div className="space-y-4 rounded-xl border border-line p-4">
                {data.status === "locked" ? (
                  <button className={`${btnCls} inline-flex w-full items-center justify-center gap-2`} disabled={busy} onClick={() => act("lock", { locked: false }, "Đã mở khoá tài khoản")}>
                    <Unlock size={16} /> Mở khoá tài khoản
                  </button>
                ) : (
                  <div>
                    <label className="mb-1 block text-sm font-semibold">Khoá tài khoản</label>
                    <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={300} className={inputCls} placeholder="Lý do khoá (bắt buộc, người dùng sẽ thấy khi đăng nhập)" />
                    <button
                      className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-err px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
                      disabled={busy || reason.trim().length < 5}
                      onClick={() => act("lock", { locked: true, reason }, "Đã khoá tài khoản, phiên đăng nhập bị chặn ngay")}
                    >
                      <Lock size={16} /> Khoá ngay
                    </button>
                  </div>
                )}
                {isSuper && (
                  <div>
                    <label className="mb-1 block text-sm font-semibold">
                      <ShieldCheck size={14} className="mr-1 inline" /> Vai trò
                    </label>
                    <div className="flex gap-2">
                      <select value={confirmRole ?? data.role} onChange={(e) => setConfirmRole(e.target.value === data.role ? null : e.target.value)} className={inputCls}>
                        {Object.entries(roles).map(([k, v]) => (
                          <option key={k} value={k}>{v}</option>
                        ))}
                      </select>
                      <button className={btnGhostCls} disabled={busy || !confirmRole} onClick={() => act("role", { role: confirmRole }, "Đã đổi vai trò")}>
                        Lưu
                      </button>
                    </div>
                    {confirmRole && <p className="mt-1 text-xs text-n3">Người này sẽ được đăng nhập lại với quyền mới.</p>}
                  </div>
                )}
              </div>
            )}

            <div>
              <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
                <History size={15} /> Lịch sử quản trị
              </h3>
              <ol className="relative space-y-3 border-l border-line pl-4">
                {data.history.map((h, i) => (
                  <motion.li key={i} initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }} className="text-sm">
                    <span className="absolute -left-[5px] mt-1.5 size-2.5 rounded-full bg-brand" />
                    <p className="font-semibold">
                      {ACTION[h.action] || h.action}
                      {h.action === "role" && `: ${roles[h.detail.from] || h.detail.from} → ${roles[h.detail.to] || h.detail.to}`}
                    </p>
                    {h.detail.reason && <p className="text-muted">“{h.detail.reason}”</p>}
                    <p className="text-xs text-muted">
                      {h.actor} · {new Date(h.created_at).toLocaleString("vi-VN")}
                    </p>
                  </motion.li>
                ))}
                {!data.history.length && <li className="text-sm text-muted">Chưa có thao tác nào.</li>}
              </ol>
            </div>
          </div>
        )}
      </motion.aside>
    </>
  );
}

function Activity30({ days }) {
  const map = Object.fromEntries(days.map((d) => [d.day, d.minutes]));
  const cells = Array.from({ length: 30 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - 29 + i);
    const key = d.toLocaleDateString("sv-SE");
    return { key, m: map[key] || 0 };
  });
  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold text-muted">30 ngày gần nhất</p>
      <div className="grid grid-cols-[repeat(30,minmax(0,1fr))] gap-[3px]">
        {cells.map((c, i) => (
          <motion.span
            key={c.key}
            title={`${new Date(`${c.key}T00:00:00`).toLocaleDateString("vi-VN")}: ${c.m} phút`}
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: i * 0.012 }}
            className="aspect-square rounded-[3px]"
            style={{ background: c.m ? `color-mix(in srgb, var(--n5) ${Math.min(100, 30 + c.m * 2)}%, transparent)` : "var(--surface-2)" }}
          />
        ))}
      </div>
    </div>
  );
}
