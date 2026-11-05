// Báo cáo thống kê (UC31): người dùng, mức hoạt động, kết quả học, giữ chân, bài khó; xuất CSV.
import { motion } from "motion/react";
import { Activity, BookCheck, Clock, Download, Flag, GraduationCap, Repeat2, Sparkles, Target, UserPlus, Users } from "lucide-react";
import { useState } from "react";
import TimeChart from "../../components/TimeChart";
import { CountUp, Stagger, staggerItem } from "../../components/fx";
import { api } from "../../lib/api";
import { useApi } from "../../lib/cache";
import { toast } from "../../lib/toast";
import AdminShell, { NeedRole, btnGhostCls, useRoles } from "../admin_content/adminUi";
import { PageState } from "../learning/LessonShell";

const PERIODS = [7, 30, 90];
const KIND = { lesson: "Kiểm tra cuối bài", milestone: "Kiểm tra chặng", placement: "Test đầu vào", guest: "Test của khách", mock_exam: "Thi thử", review: "Ôn tập" };
const ROLE = { learner: "Học viên", editor: "Biên tập viên", moderator: "Kiểm duyệt viên", sysadmin: "Quản trị hệ thống", superadmin: "Super Admin" };
const pct = (v) => (v == null ? "-" : `${Math.round(v * 100)}%`);

function Tile({ icon, label, value, hint, tone = "var(--brand)", format }) {
  const Icon = icon;
  return (
    <motion.div variants={staggerItem} whileHover={{ y: -3 }} className="panel relative overflow-hidden p-4">
      <span className="absolute -right-3 -top-3 grid size-14 place-items-center rounded-full opacity-15" style={{ background: tone }} />
      <Icon size={18} style={{ color: tone }} />
      <p className="mt-2 text-2xl font-black tabular-nums text-ink">
        {typeof value === "number" ? <CountUp value={value} format={format} /> : value}
      </p>
      <p className="text-xs font-semibold text-muted">{label}</p>
      {hint && <p className="mt-1 text-[0.7rem] text-muted">{hint}</p>}
    </motion.div>
  );
}

function Bars({ items, total }) {
  return (
    <ul className="space-y-2.5">
      {items.map(([label, n], i) => (
        <li key={label}>
          <div className="flex justify-between text-sm">
            <span>{label}</span>
            <b className="tabular-nums">{n.toLocaleString("vi-VN")}</b>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-2">
            <motion.div className="h-full rounded-full bg-brand" initial={{ width: 0 }} animate={{ width: `${(n / Math.max(1, total)) * 100}%` }} transition={{ delay: i * 0.06, type: "spring", stiffness: 90 }} />
          </div>
        </li>
      ))}
      {!items.length && <li className="text-sm text-muted">Chưa có dữ liệu trong kỳ.</li>}
    </ul>
  );
}

export default function StatsPage() {
  const { canManageSystem } = useRoles();
  const [days, setDays] = useState(30);
  const { data, error, loading } = useApi(canManageSystem ? `/admin/users/stats?days=${days}` : null);

  const exportCsv = () => api.download(`/admin/users/stats?days=${days}&format=csv`, `ekigo-thong-ke-${days}-ngay.csv`).catch((e) => toast.error(e.message));

  const actions = canManageSystem && (
    <div className="flex items-center gap-2">
      <div className="relative flex rounded-full bg-surface-2 p-1">
        {PERIODS.map((p) => (
          <button key={p} onClick={() => setDays(p)} className={`relative rounded-full px-3 py-1 text-sm font-semibold ${p === days ? "text-on-brand" : "text-muted"}`}>
            {p === days && <motion.span layoutId="stat-period" className="absolute inset-0 rounded-full bg-brand" />}
            <span className="relative">{p} ngày</span>
          </button>
        ))}
      </div>
      <button className={`${btnGhostCls} inline-flex items-center gap-1.5`} onClick={exportCsv}>
        <Download size={15} /> CSV
      </button>
    </div>
  );

  return (
    <AdminShell title="Báo cáo thống kê" actions={actions}>
      {!canManageSystem ? (
        <NeedRole />
      ) : !data ? (
        <PageState loading={loading} error={error} />
      ) : (
        <Body data={data} />
      )}
    </AdminShell>
  );
}

function Body({ data }) {
  const t = data.totals;
  const kinds = Object.entries(data.attempts_by_kind).map(([k, n]) => [KIND[k] || k, n]).sort((a, b) => b[1] - a[1]);
  const roles = Object.entries(data.roles).map(([k, n]) => [ROLE[k] || k, n]).sort((a, b) => b[1] - a[1]);
  return (
    <div className="space-y-5">
      <Stagger className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-5">
        <Tile icon={Users} label="Người dùng" value={t.users} hint={`${t.learners} học viên · ${t.locked} bị khoá`} />
        <Tile icon={UserPlus} label={`Đăng ký mới (${data.days} ngày)`} value={t.new_users} tone="var(--n4)" />
        <Tile icon={Activity} label="Hoạt động hôm nay" value={t.dau} hint={`${t.wau} người trong 7 ngày`} tone="var(--n5)" />
        <Tile icon={Repeat2} label="Giữ chân ngày 7" value={pct(t.retention_d7)} hint={t.retention_cohort ? `trên ${t.retention_cohort} người đủ 7 ngày` : "chưa đủ dữ liệu"} tone="var(--n2)" />
        <Tile icon={Clock} label="Phút học" value={t.minutes} tone="var(--n3)" />
        <Tile icon={BookCheck} label="Bài hoàn thành" value={t.lessons_completed} tone="var(--n5)" />
        <Tile icon={Target} label="Lượt kiểm tra" value={t.quiz_attempts} hint={`Đúng trung bình ${pct(t.avg_ratio)}`} tone="var(--n4)" />
        <Tile icon={GraduationCap} label="Bài thi thử" value={t.mock_exams} hint={`Tỉ lệ đỗ ${pct(t.mock_pass_rate)}`} tone="var(--n1)" />
        <Tile icon={Sparkles} label="Lượt gọi AI" value={t.ai_calls} tone="var(--n2)" />
        <Tile icon={Flag} label="Phiếu báo lỗi đang mở" value={t.open_tickets} hint={`${t.published_lessons} bài · ${t.published_questions} câu đã xuất bản`} tone="var(--err)" />
      </Stagger>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="panel p-4">
          <TimeChart title="Học viên hoạt động mỗi ngày" data={data.daily} series={[{ key: "active_users", label: "Hoạt động", color: "var(--n4)" }]} />
        </div>
        <div className="panel p-4">
          <TimeChart title="Đăng ký mới mỗi ngày" kind="bar" data={data.daily} series={[{ key: "new_users", label: "Đăng ký mới", color: "var(--brand)" }]} />
        </div>
        <div className="panel p-4">
          <TimeChart title="Bài hoàn thành mỗi ngày" kind="bar" data={data.daily} series={[{ key: "lessons_completed", label: "Bài hoàn thành", color: "var(--n5)" }]} />
        </div>
        <div className="panel p-4">
          <TimeChart title="Phút học mỗi ngày" data={data.daily} unit=" phút" series={[{ key: "minutes", label: "Phút học", color: "var(--n3)" }]} />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="panel p-4">
          <h2 className="mb-3 font-semibold">Lượt kiểm tra theo loại</h2>
          <Bars items={kinds} total={kinds[0]?.[1]} />
        </div>
        <div className="panel p-4">
          <h2 className="mb-3 font-semibold">Người dùng theo vai trò</h2>
          <Bars items={roles} total={roles[0]?.[1]} />
        </div>
        <div className="panel p-4">
          <h2 className="mb-1 font-semibold">Bài khó nhất</h2>
          <p className="mb-3 text-xs text-muted">Tỉ lệ đạt bài kiểm tra cuối bài thấp nhất (từ 3 lượt trở lên).</p>
          <ol className="space-y-2">
            {data.hard_lessons.map((h, i) => (
              <motion.li key={h.lesson} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.06 }} className="flex items-center gap-3 rounded-lg bg-surface-2 px-3 py-2 text-sm">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-err/15 text-xs font-bold text-err">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate">{h.lesson}</span>
                <span className="text-right text-xs text-muted">
                  <b className="text-sm text-ink">{pct(h.pass_rate)}</b> đạt
                  <br />
                  {h.attempts} lượt
                </span>
              </motion.li>
            ))}
            {!data.hard_lessons.length && <li className="text-sm text-muted">Chưa đủ lượt kiểm tra để xếp hạng.</li>}
          </ol>
        </div>
      </div>

      <details className="panel p-4">
        <summary className="cursor-pointer font-semibold">Bảng số liệu theo ngày</summary>
        <div className="mt-3 max-h-80 overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-surface text-left text-xs text-muted">
              <tr>
                {["Ngày", "Đăng ký", "Hoạt động", "Phút học", "Bài xong", "Kiểm tra", "Gọi AI"].map((h) => (
                  <th key={h} className="px-2 py-1.5 font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {[...data.daily].reverse().map((d) => (
                <tr key={d.day} className="border-t border-line">
                  <td className="px-2 py-1">{new Date(`${d.day}T00:00:00`).toLocaleDateString("vi-VN")}</td>
                  <td className="px-2 py-1">{d.new_users}</td>
                  <td className="px-2 py-1">{d.active_users}</td>
                  <td className="px-2 py-1">{d.minutes}</td>
                  <td className="px-2 py-1">{d.lessons_completed}</td>
                  <td className="px-2 py-1">{d.quiz_attempts}</td>
                  <td className="px-2 py-1">{d.ai_calls}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
