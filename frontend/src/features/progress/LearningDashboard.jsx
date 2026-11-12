// Dashboard tiến độ học (UC14, FR-20): chuỗi ngày, thời gian học so với mục tiêu, tiến độ lộ trình theo chặng,
// mức thuộc từ vựng / Kanji / ngữ pháp, độ chính xác theo kỹ năng, lịch sử kiểm tra và thi thử.
import { motion } from "motion/react";
import { BookOpenCheck, Flame, NotebookPen, Timer, Trophy } from "lucide-react";
import { Link } from "react-router-dom";
import { CountUp, Reveal, Stagger, staggerItem } from "../../components/fx";
import { lineColor } from "../../components/transit";
import { useApi } from "../../lib/cache";

const SKILL_AXES = [
  ["vocabulary", "Từ vựng"],
  ["kanji", "Kanji"],
  ["grammar", "Ngữ pháp"],
  ["reading", "Đọc hiểu"],
  ["listening", "Nghe hiểu"],
];

function Ring({ value, size = 76, stroke = 8, color = "var(--brand)", children }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-line)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          whileInView={{ strokeDashoffset: c * (1 - Math.min(1, value)) }}
          viewport={{ once: true }}
          transition={{ duration: 1.1, ease: "easeOut" }}
        />
      </svg>
      <span className="absolute text-center">{children}</span>
    </span>
  );
}

// Biểu đồ mạng nhện độ chính xác theo kỹ năng
function SkillRadar({ skills }) {
  const by = Object.fromEntries(skills.map((s) => [s.skill, s]));
  const R = 90;
  const pt = (i, v) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / SKILL_AXES.length;
    return [110 + Math.cos(a) * R * v, 110 + Math.sin(a) * R * v];
  };
  const poly = SKILL_AXES.map(([k], i) => pt(i, by[k]?.ratio ?? 0).join(",")).join(" ");
  return (
    <svg viewBox="-34 -6 288 232" className="mx-auto w-full max-w-sm" role="img" aria-label="Độ chính xác theo kỹ năng">
      {[0.25, 0.5, 0.75, 1].map((lv) => (
        <polygon key={lv} points={SKILL_AXES.map((_, i) => pt(i, lv).join(",")).join(" ")} fill="none" stroke="var(--color-line)" strokeWidth="1" />
      ))}
      {SKILL_AXES.map(([k, name], i) => {
        const [x, y] = pt(i, 1.18);
        const [lx, ly] = pt(i, 1);
        return (
          <g key={k}>
            <line x1="110" y1="110" x2={lx} y2={ly} stroke="var(--color-line)" />
            <text x={x} y={y} textAnchor="middle" dominantBaseline="middle" className="fill-current text-[9px]" style={{ fill: by[k] ? "var(--ink)" : "var(--muted)" }}>
              {name}
              {by[k] ? ` ${Math.round(by[k].ratio * 100)}%` : ""}
            </text>
          </g>
        );
      })}
      <motion.polygon
        points={poly}
        fill="color-mix(in srgb, var(--brand) 25%, transparent)"
        stroke="var(--brand)"
        strokeWidth="2"
        initial={{ scale: 0.8, opacity: 0 }}
        whileInView={{ scale: 1, opacity: 1 }}
        viewport={{ once: true }}
        style={{ transformOrigin: "110px 110px" }}
        transition={{ duration: 0.8, type: "spring" }}
      />
    </svg>
  );
}

function MasteryBar({ label, s, color }) {
  const total = Math.max(1, s.total);
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="tabular-nums text-muted">
          <b className="text-ink">{s.mature}</b> thuộc · {s.learning} đang nhớ · {s.new} mới
        </span>
      </div>
      <div className="mt-1.5 flex h-3 overflow-hidden rounded-full bg-line">
        {[
          [s.mature, color],
          [s.learning, `color-mix(in srgb, ${color} 45%, transparent)`],
        ].map(([n, c], i) => (
          <motion.span key={i} style={{ background: c }} initial={{ width: 0 }} whileInView={{ width: `${(n / total) * 100}%` }} viewport={{ once: true }} transition={{ duration: 0.9, delay: i * 0.15 }} />
        ))}
      </div>
    </div>
  );
}

export default function LearningDashboard() {
  const { data: o, loading } = useApi("/progress/overview");
  if (loading) return <div className="mt-8 grid gap-3 md:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-28" />)}</div>;
  if (!o) return null;
  const goal = o.daily_minutes_goal;
  const level = o.roadmap?.level || "N5";
  return (
    <div className="mt-8 space-y-6">
      <Stagger className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <motion.div variants={staggerItem} className="panel flex items-center gap-4 p-4">
          <span className={`flex h-14 w-14 items-center justify-center rounded-2xl ${o.streak ? "bg-n3/15 text-n3" : "bg-surface-2 text-muted"}`}>
            <Flame size={28} className={o.streak ? "animate-pulse" : ""} />
          </span>
          <div>
            <p className="text-sm text-muted">Chuỗi ngày học</p>
            <p className="text-3xl font-extrabold"><CountUp value={o.streak} /> <span className="text-base font-semibold text-muted">ngày</span></p>
            <p className="text-xs text-muted">Dài nhất {o.longest_streak} ngày</p>
          </div>
        </motion.div>
        <motion.div variants={staggerItem} className="panel flex items-center gap-4 p-4">
          <Ring value={o.time.today / goal} color={o.time.today >= goal ? "var(--ok)" : "var(--brand)"}>
            <Timer size={20} className="mx-auto text-muted" />
          </Ring>
          <div>
            <p className="text-sm text-muted">Hôm nay</p>
            <p className="text-3xl font-extrabold"><CountUp value={o.time.today} /><span className="text-base font-semibold text-muted">/{goal} phút</span></p>
            <p className="text-xs text-muted">Tuần này {o.time.week} phút</p>
          </div>
        </motion.div>
        <motion.div variants={staggerItem} className="panel flex items-center gap-4 p-4">
          <Ring value={(o.roadmap?.percent || 0) / 100} color={lineColor(level)}>
            <span className="text-sm font-bold">{o.roadmap?.percent || 0}%</span>
          </Ring>
          <div>
            <p className="text-sm text-muted">Tuyến {level}</p>
            <p className="text-3xl font-extrabold"><CountUp value={o.roadmap?.lessons_done || 0} /><span className="text-base font-semibold text-muted">/{o.roadmap?.lessons_total || 0} ga</span></p>
            <p className="text-xs text-muted">{o.roadmap?.parts_done || 0}/{o.roadmap?.parts_total || 0} phần đã học</p>
          </div>
        </motion.div>
        <motion.div variants={staggerItem} className="panel flex items-center gap-4 p-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-err/10 text-err">
            <NotebookPen size={26} />
          </span>
          <div>
            <p className="text-sm text-muted">Sổ tay lỗi sai</p>
            <p className="text-3xl font-extrabold"><CountUp value={o.mistakes.open} /> <span className="text-base font-semibold text-muted">câu</span></p>
            <p className="text-xs text-muted">Đã gỡ {o.mistakes.resolved} câu</p>
          </div>
        </motion.div>
      </Stagger>

      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <Reveal className="panel p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Mức thuộc</h2>
            <Link to="/on-tap" className="btn btn-primary px-3 py-1.5 text-sm">
              <BookOpenCheck size={16} /> Ôn tập hôm nay
            </Link>
          </div>
          <p className="text-sm text-muted">“Thuộc” là mục nhớ được ít nhất 21 ngày theo lịch ôn.</p>
          <div className="mt-4 space-y-4">
            <MasteryBar label="Từ vựng" s={o.srs.vocabulary} color="var(--n5)" />
            <MasteryBar label="Kanji" s={o.srs.kanji} color="var(--n4)" />
            <MasteryBar label="Ngữ pháp" s={o.srs.grammar} color="var(--n2)" />
            {o.srs.note?.total > 0 && <MasteryBar label="Sổ từ" s={o.srs.note} color="var(--n3)" />}
            {o.srs.sentence?.total > 0 && <MasteryBar label="Câu nghe chép" s={o.srs.sentence} color="var(--n1)" />}
          </div>
          {o.roadmap?.milestones?.length > 0 && (
            <>
              <h3 className="mt-6 font-semibold">Theo chặng</h3>
              <ul className="mt-2 space-y-2">
                {o.roadmap.milestones.map((m) => (
                  <li key={m.title} className="flex items-center gap-3 text-sm">
                    <span className="w-48 truncate">{m.title}</span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-line">
                      <motion.span className="block h-full rounded-full" style={{ background: lineColor(level) }} initial={{ width: 0 }} whileInView={{ width: `${m.total ? (m.done / m.total) * 100 : 0}%` }} viewport={{ once: true }} transition={{ duration: 0.8 }} />
                    </span>
                    <span className="w-10 text-right tabular-nums text-muted">{m.done}/{m.total}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Reveal>
        <Reveal delay={0.1} className="panel p-5">
          <h2 className="text-lg font-bold">Kỹ năng</h2>
          <p className="text-sm text-muted">Tỉ lệ đúng trong mọi bài kiểm tra và thi thử.</p>
          {o.skills.length ? <SkillRadar skills={o.skills} /> : <p className="py-10 text-center text-sm text-muted">Làm bài kiểm tra cuối bài để thấy biểu đồ kỹ năng.</p>}
        </Reveal>
      </div>

      {o.history.length > 0 && (
        <Reveal className="panel overflow-hidden">
          <h2 className="flex items-center gap-2 p-5 pb-3 text-lg font-bold">
            <Trophy size={18} className="text-brand" /> Lịch sử kiểm tra và thi thử
          </h2>
          <ul className="divide-y divide-line">
            {o.history.map((h) => (
              <li key={h.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${h.passed ? "bg-ok" : "bg-err"}`} />
                <span className="flex-1 truncate font-medium">{h.title}</span>
                <span className="tabular-nums">{h.score?.total != null ? `${h.score.total}/180` : h.ratio != null ? `${Math.round(h.ratio * 100)}%` : "--"}</span>
                <span className="hidden w-28 text-right text-muted sm:block">{new Date(h.finished_at).toLocaleDateString("vi-VN")}</span>
              </li>
            ))}
          </ul>
        </Reveal>
      )}
    </div>
  );
}
