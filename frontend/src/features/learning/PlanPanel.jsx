// Kế hoạch học cá nhân (UC16.2) - tự tối ưu lại mỗi tuần (UC16.3). Đặt trong trang Lộ trình của tôi.
// Số liệu do hệ thống tính từ mục tiêu, thói quen và điểm yếu thật; AI (nếu bật) chỉ viết lời nhắn, có nhãn.
import { motion } from "motion/react";
import { CalendarClock, CheckCircle2, ChevronRight, RefreshCw, Sparkles, Target } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { EASE_OUT } from "../../components/fx";
import { api } from "../../lib/api";
import { setCached, useApi } from "../../lib/cache";
import { toast } from "../../lib/toast";

const STATUS = {
  on_track: { label: "Kịp ngày thi", color: "var(--ok)" },
  behind: { label: "Đang chậm so với ngày thi", color: "var(--err)" },
  no_exam: { label: "Chưa đặt ngày thi", color: "var(--muted)" },
  done: { label: "Đã xong tuyến", color: "var(--ok)" },
};
const vnDate = (iso) => (iso ? new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" }) : "--");

export default function PlanPanel() {
  const { data: plan, error, loading } = useApi("/learning/plan");
  const [busy, setBusy] = useState(false);

  const refresh = async () => {
    setBusy(true);
    try {
      setCached("/learning/plan", await api.post("/learning/plan/refresh"));
      toast("Đã tính lại kế hoạch theo tiến độ mới nhất");
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (!plan) {
    if (loading) return <div className="panel h-40 animate-pulse" aria-label="Đang tải kế hoạch" />;
    return error ? null : null;
  }
  const st = STATUS[plan.status] || STATUS.no_exam;
  const reviewPct = Math.round((plan.daily.review / Math.max(1, plan.daily.total)) * 100);

  return (
    <section className="panel overflow-hidden" aria-labelledby="plan-title">
      <div className="flex flex-wrap items-start justify-between gap-3 p-5 pb-0">
        <div>
          <h2 id="plan-title" className="flex items-center gap-2 text-lg font-bold">
            <Target size={19} className="text-brand" /> Kế hoạch của bạn
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Tính ngày {vnDate(plan.generated_at)} · tự điều chỉnh lại ngày {vnDate(plan.next_refresh)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full px-2.5 py-1 text-xs font-semibold" style={{ color: st.color, background: `color-mix(in oklab, ${st.color} 12%, transparent)` }}>
            {st.label}
          </span>
          <button onClick={refresh} disabled={busy} className="rounded-full p-2 text-muted transition-colors hover:bg-[var(--hairline)] hover:text-ink disabled:opacity-40" aria-label="Tính lại kế hoạch" title="Tính lại ngay">
            <RefreshCw size={16} className={busy ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      <div className="grid gap-4 p-5 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <p className="text-sm text-muted">Mỗi ngày {plan.daily.total} phút</p>
          <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-surface-2" role="img" aria-label={`Ôn tập ${plan.daily.review} phút, bài mới ${plan.daily.new} phút`}>
            <motion.span className="h-full bg-n4" initial={{ width: 0 }} animate={{ width: `${reviewPct}%` }} transition={{ duration: 0.5, ease: EASE_OUT }} />
            <motion.span className="ml-0.5 h-full flex-1 bg-n5" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} />
          </div>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-n4" /> Ôn tập <b className="tabular-nums">{plan.daily.review} phút</b>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-n5" /> Bài mới <b className="tabular-nums">{plan.daily.new} phút</b>
            </span>
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-1">
          <div>
            <dt className="text-muted">Nhịp học</dt>
            <dd className="font-semibold tabular-nums">
              {plan.pace.lessons_per_week} bài / tuần
              {plan.pace.required_per_week > plan.pace.lessons_per_week && <span className="font-normal text-err"> · cần {plan.pace.required_per_week}</span>}
            </dd>
          </div>
          <div>
            <dt className="text-muted">{plan.goal.days_left != null && plan.goal.days_left > 0 ? `Còn ${plan.goal.days_left} ngày đến kỳ thi` : "Dự kiến xong tuyến"}</dt>
            <dd className="font-semibold tabular-nums">{plan.eta ? vnDate(plan.eta) : "Đã xong"}</dd>
          </div>
        </dl>
      </div>

      {plan.note && (
        <div className="mx-5 rounded-2xl bg-brand-soft px-4 py-3 text-sm">
          {plan.ai_generated && (
            <span className="mb-1 flex items-center gap-1 text-xs font-semibold text-brand">
              <Sparkles size={12} /> Lời nhắn do AI viết
            </span>
          )}
          {plan.note}
        </div>
      )}

      {(plan.changes?.length > 0 || plan.advice?.length > 0) && (
        <ul className="space-y-1.5 px-5 pt-4 text-sm">
          {[...(plan.changes || []), ...(plan.advice || [])].map((t) => (
            <li key={t} className="flex gap-2">
              <ChevronRight size={15} className="mt-0.5 shrink-0 text-muted" /> {t}
            </li>
          ))}
        </ul>
      )}

      {plan.weeks.some((w) => w.lessons.length) && (
        <div className="mt-4 border-t border-[var(--hairline)] p-5">
          <p className="flex items-center gap-1.5 text-sm font-semibold">
            <CalendarClock size={16} /> Lịch 4 tuần tới
          </p>
          <ol className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
            {plan.weeks.map((w) => (
              <li key={w.week} className="rounded-xl bg-surface-2 p-3">
                <p className="text-xs font-semibold text-muted tabular-nums">
                  Tuần {w.week} · {vnDate(w.from)} - {vnDate(w.to)}
                </p>
                <ul className="mt-2 space-y-1 text-sm">
                  {w.lessons.map((l) => (
                    <li key={l.id} className={`flex items-start gap-1.5 ${l.done ? "text-muted line-through" : ""}`}>
                      {l.done ? <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-ok" /> : <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-n5" />}
                      <Link to={`/hoc/bai/${l.id}`} className="min-w-0 hover:text-brand">
                        {l.title}
                      </Link>
                    </li>
                  ))}
                  {!w.lessons.length && <li className="text-muted">Ôn tập, làm đề thi thử</li>}
                </ul>
              </li>
            ))}
          </ol>
        </div>
      )}

      {plan.focus?.length > 0 && (
        <div className="border-t border-[var(--hairline)] p-5">
          <p className="text-sm font-semibold">Cần tập trung</p>
          <ul className="mt-2 grid gap-2 sm:grid-cols-3">
            {plan.focus.map((f) => (
              <li key={f.skill}>
                <Link to={f.link} className="panel lift flex h-full flex-col p-3 text-sm">
                  <span className="font-semibold">
                    {f.label} <span className="font-normal text-muted tabular-nums">· {f.count} câu sai</span>
                  </span>
                  <span className="mt-0.5 text-muted">{f.action}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      {plan.goal.exam_date == null && plan.status !== "done" && (
        <p className="border-t border-[var(--hairline)] px-5 py-3 text-sm text-muted">
          Đặt ngày thi và số phút mỗi ngày ở{" "}
          <Link to="/ho-so" className="font-medium text-brand hover:underline">
            Hồ sơ
          </Link>{" "}
          để kế hoạch tính xem bạn có kịp kỳ thi không.
        </p>
      )}
    </section>
  );
}
