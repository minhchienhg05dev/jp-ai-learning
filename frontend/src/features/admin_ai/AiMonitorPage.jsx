// Giám sát và cấu hình AI (UC29, BR16, BR17): số lượt, tỉ lệ lỗi, độ trễ, chi phí, cảnh báo;
// bật / tắt từng tính năng và đổi hạn mức mỗi ngày (mỗi lần lưu là một phiên bản mới, xem lại được).
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, Bot, CheckCircle2, Info, Loader2, PlugZap, Power, Save, ThumbsDown, ThumbsUp, TriangleAlert, XCircle, Zap } from "lucide-react";
import { useEffect, useState } from "react";
import TimeChart from "../../components/TimeChart";
import { CountUp, Stagger, staggerItem } from "../../components/fx";
import { api } from "../../lib/api";
import { refresh, useApi } from "../../lib/cache";
import { toast } from "../../lib/toast";
import AdminShell, { NeedRole, btnCls, inputCls, useRoles } from "../admin_content/adminUi";
import { PageState } from "../learning/LessonShell";

const ALERT = {
  err: { icon: AlertTriangle, cls: "border-err/40 bg-err/5 text-err" },
  warn: { icon: TriangleAlert, cls: "border-n3/40 bg-n3/5 text-n3" },
  info: { icon: Info, cls: "border-line bg-surface-2 text-muted" },
};
const pct = (v) => (v == null ? "-" : `${Math.round(v * 100)}%`);
const ms = (v) => (v == null ? "-" : v >= 1000 ? `${(v / 1000).toFixed(1)} s` : `${v} ms`);

export default function AiMonitorPage() {
  const { canManageSystem } = useRoles();
  const [days, setDays] = useState(7);
  const { data, error, loading } = useApi(canManageSystem ? `/admin/ai/overview?days=${days}` : null);
  const actions = canManageSystem && (
    <div className="relative flex rounded-full bg-surface-2 p-1">
      {[1, 7, 30].map((p) => (
        <button key={p} onClick={() => setDays(p)} className={`relative rounded-full px-3 py-1 text-sm font-semibold ${p === days ? "text-on-brand" : "text-muted"}`}>
          {p === days && <motion.span layoutId="ai-period" className="absolute inset-0 rounded-full bg-brand" />}
          <span className="relative">{p === 1 ? "Hôm nay" : `${p} ngày`}</span>
        </button>
      ))}
    </div>
  );
  return (
    <AdminShell title="Giám sát và cấu hình AI" actions={actions}>
      {!canManageSystem ? <NeedRole /> : !data ? <PageState loading={loading} error={error} /> : <Body data={data} />}
    </AdminShell>
  );
}

// Gọi thử AI một câu ngắn: biết ngay khoá đúng / sai, tên mô hình có tồn tại, có hết hạn mức không.
function TestButton() {
  const [state, setState] = useState(null);
  const run = async () => {
    setState({ busy: true });
    try {
      setState(await api.post("/admin/ai/test", {}));
    } catch (e) {
      setState({ ok: false, message: e.message });
    }
  };
  return (
    <div className="w-full sm:w-auto sm:max-w-sm">
      <button className={`${btnCls} inline-flex items-center gap-1.5`} onClick={run} disabled={state?.busy}>
        {state?.busy ? <Loader2 size={16} className="animate-spin" /> : <Zap size={16} />} Kiểm tra kết nối AI
      </button>
      <AnimatePresence>
        {state && !state.busy && (
          <motion.p
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            role="status"
            className={`mt-2 flex items-start gap-1.5 text-sm ${state.ok ? "text-ok" : "text-err"}`}
          >
            {state.ok ? <CheckCircle2 size={16} className="mt-0.5 shrink-0" /> : <XCircle size={16} className="mt-0.5 shrink-0" />}
            <span>
              {state.ok ? `Kết nối tốt. ${state.message}` : state.message}
              {state.ok && state.reply && <span className="text-muted"> AI đáp: “{state.reply}”.</span>}
            </span>
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

function Body({ data }) {
  const t = data.totals;
  const p = data.provider;
  return (
    <div className="space-y-5">
      <div className="panel relative flex flex-wrap items-center gap-4 overflow-hidden p-5">
        <motion.span
          className="grid size-14 place-items-center rounded-2xl text-white shadow-lg"
          style={{ background: p.configured ? "var(--ok)" : "var(--muted)" }}
        >
          {p.configured ? <Bot size={28} /> : <PlugZap size={28} />}
        </motion.span>
        <div className="min-w-0 flex-1">
          <p className="text-lg font-bold">{p.configured ? `Đang kết nối ${p.name}` : "Chưa kết nối nhà cung cấp AI"}</p>
          <p className="text-sm text-muted">
            {p.configured ? `Mô hình: ${p.model || "mặc định"}. ` : "Khoá AI đặt trong file .env của máy chủ (không lưu trên web). "}
            Khi AI tắt hoặc lỗi, mọi tính năng tự chuyển sang chế độ dự phòng.
          </p>
        </div>
        <TestButton />
      </div>

      <Stagger className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {[
          ["Lượt gọi", t.calls],
          ["Thành công", pct(t.ok_rate)],
          ["Dự phòng", t.fallback],
          ["Lỗi / bị chặn", t.errors],
          ["Người dùng", t.users],
        ].map(([label, v]) => (
          <motion.div key={label} variants={staggerItem} className="panel p-4">
            <p className="text-2xl font-black tabular-nums text-ink">{typeof v === "number" ? <CountUp value={v} /> : v}</p>
            <p className="text-xs font-semibold text-muted">{label}</p>
          </motion.div>
        ))}
      </Stagger>

      <AnimatePresence>
        {data.alerts.length > 0 && (
          <motion.ul initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="space-y-2">
            {data.alerts.map((a, i) => {
              const A = ALERT[a.level];
              return (
                <motion.li key={a.text} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.06 }} className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-sm ${A.cls}`}>
                  <A.icon size={16} className="mt-0.5 shrink-0" /> <span className="text-ink">{a.text}</span>
                </motion.li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>

      <div className="panel p-4">
        <TimeChart
          title="Lượt gọi AI theo ngày"
          kind="bar"
          data={data.daily}
          series={[
            { key: "ok", label: "Thành công", color: "var(--ok)" },
            { key: "fallback", label: "Dự phòng", color: "var(--n3)" },
            { key: "error", label: "Lỗi / bị chặn", color: "var(--err)" },
          ]}
        />
      </div>

      <div className="panel overflow-hidden">
        <h2 className="border-b border-line px-4 py-3 font-semibold">Theo tính năng</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[46rem] text-sm">
            <thead className="bg-surface-2 text-left text-xs text-muted">
              <tr>
                {["Tính năng", "Lượt", "Tỉ lệ lỗi", "Độ trễ giữa", "Chậm nhất 5%", "Chi phí", "Đánh giá", "Người dùng"].map((h) => (
                  <th key={h} className="px-3 py-2 font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {data.features.map((f) => (
                <tr key={f.feature} className="border-t border-line">
                  <td className="px-3 py-2 font-semibold">{f.name}</td>
                  <td className="px-3 py-2">{f.calls}</td>
                  <td className="px-3 py-2">
                    <span className="inline-flex items-center gap-2">
                      <span className="h-1.5 w-14 overflow-hidden rounded-full bg-surface-2">
                        <motion.span className="block h-full rounded-full" style={{ background: f.error_rate > 0.1 ? "var(--err)" : "var(--ok)" }} initial={{ width: 0 }} animate={{ width: `${Math.max(4, f.error_rate * 100)}%` }} />
                      </span>
                      {pct(f.error_rate)}
                    </span>
                  </td>
                  <td className="px-3 py-2">{ms(f.p50_ms)}</td>
                  <td className="px-3 py-2">{ms(f.p95_ms)}</td>
                  <td className="px-3 py-2">${f.cost_usd.toFixed(2)}</td>
                  <td className="px-3 py-2">
                    <span className="inline-flex items-center gap-2 text-xs">
                      <ThumbsUp size={13} className="text-ok" /> {f.helpful}
                      <ThumbsDown size={13} className="text-err" /> {f.wrong}
                    </span>
                  </td>
                  <td className="px-3 py-2">{f.users}</td>
                </tr>
              ))}
              {!data.features.length && (
                <tr>
                  <td colSpan={8} className="px-3 py-8 text-center text-muted">Chưa có lượt gọi nào trong kỳ.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <div>
          <h2 className="mb-2 font-semibold">Cấu hình từng tính năng</h2>
          <div className="grid gap-3 md:grid-cols-3 lg:grid-cols-3">
            {data.configs.map((c) => (
              <ConfigCard key={c.feature} c={c} days={data.days} />
            ))}
          </div>
        </div>
        <div className="panel p-4">
          <h2 className="mb-3 font-semibold">Dùng nhiều nhất</h2>
          <ol className="space-y-2 text-sm">
            {data.top_users.map((u, i) => (
              <li key={i} className="flex items-center gap-2">
                <span className="grid size-6 place-items-center rounded-full bg-surface-2 text-xs font-bold">{i + 1}</span>
                <span className="flex-1 truncate">{u.name}</span>
                <b className="tabular-nums">{u.calls}</b>
              </li>
            ))}
            {!data.top_users.length && <li className="text-muted">Chưa có dữ liệu.</li>}
          </ol>
        </div>
      </div>
    </div>
  );
}

function ConfigCard({ c, days }) {
  const [enabled, setEnabled] = useState(c.enabled);
  const [limit, setLimit] = useState(c.daily_limit);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setEnabled(c.enabled);
    setLimit(c.daily_limit);
  }, [c.enabled, c.daily_limit]);
  const dirty = enabled !== c.enabled || Number(limit) !== c.daily_limit;

  const save = async () => {
    setBusy(true);
    try {
      await api.put(`/admin/ai/configs/${c.feature}`, { enabled, daily_limit: Number(limit), note: note || null });
      toast(`Đã lưu cấu hình ${c.name}, áp dụng trong vòng 1 phút`);
      setNote("");
      refresh(`/admin/ai/overview?days=${days}`);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.div layout className={`panel p-4 transition-opacity ${enabled ? "" : "opacity-80"}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold">{c.name}</p>
          <p className="text-xs text-muted">{c.version ? `Phiên bản ${c.version}` : "Đang dùng mặc định"}</p>
        </div>
        <button
          role="switch"
          aria-checked={enabled}
          aria-label={`Bật tắt ${c.name}`}
          onClick={() => setEnabled((v) => !v)}
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${enabled ? "bg-ok" : "bg-line"}`}
        >
          <motion.span layout className="absolute top-0.5 size-5 rounded-full bg-white shadow" style={{ left: enabled ? "1.375rem" : "0.125rem" }} transition={{ type: "spring", bounce: 0, duration: 0.35 }} />
        </button>
      </div>
      <p className={`mt-2 inline-flex items-center gap-1 text-xs font-semibold ${enabled ? "text-ok" : "text-muted"}`}>
        {enabled ? <CheckCircle2 size={13} /> : <Power size={13} />} {enabled ? "Đang bật" : "Đã tắt, dùng chế độ dự phòng"}
      </p>
      <label className="mt-3 block text-xs font-semibold text-muted">
        Hạn mức ({c.unit})
        <input type="number" min={0} max={1000} value={limit} onChange={(e) => setLimit(e.target.value)} className={`${inputCls} mt-1`} />
      </label>
      <p className="mt-1 text-[0.7rem] text-muted">Mặc định {c.default_limit}</p>
      <AnimatePresence>
        {dirty && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Ghi chú thay đổi (không bắt buộc)" className={`${inputCls} mt-2`} />
            <button className={`${btnCls} mt-2 inline-flex w-full items-center justify-center gap-1.5`} disabled={busy || limit === "" || limit < 0} onClick={save}>
              <Save size={15} /> Lưu phiên bản mới
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      {c.history.length > 0 && (
        <details className="mt-3 text-xs">
          <summary className="cursor-pointer text-muted">Lịch sử ({c.history.length})</summary>
          <ul className="mt-2 space-y-1.5">
            {c.history.map((h) => (
              <li key={h.version} className="rounded bg-surface-2 px-2 py-1">
                <b>v{h.version}</b> · {h.status === "disabled" ? "tắt" : h.status === "active" ? "bật" : h.status} · {h.daily_limit ?? "mặc định"}
                {h.note && <span className="block text-muted">{h.note}</span>}
                <span className="block text-muted">{h.created_at ? new Date(h.created_at).toLocaleString("vi-VN") : ""}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </motion.div>
  );
}
