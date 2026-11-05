// Tiến độ và thành tích: chuỗi ngày học, lịch hoạt động, bảng Kana tô theo mức thuộc, Kanji và từ vựng theo cấp,
// thành tích, các lượt luyện gần đây, và tiến độ lộ trình nếu đã đăng nhập.
import { motion } from "motion/react";
import { Lock } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import { LineMark, lineColor } from "../../components/transit";
import { api } from "../../lib/api";
import { ACHIEVEMENTS } from "./achievements";
import { DOJO_NAMES, MODES } from "./engine";
import { KANA } from "./kana";
import { countLearned, dayKey, dayStreak, useProgress } from "./progress";
import { AchievementIcon, CountUp, masteryStyle } from "./ui";
import BackBar, { Crumb } from "../../components/BackButton";

const WEEKS = 18;
const TOTALS = { kanji: { N5: 80, N4: 167, N3: 370 }, vocab: { N5: 683, N4: 640, N3: 1730 } };

function Heatmap({ days }) {
  const cells = useMemo(() => {
    const end = new Date();
    // Cột là tuần (thứ Hai đến Chủ nhật), cột cuối là tuần hiện tại
    const start = new Date(end);
    start.setDate(end.getDate() - ((end.getDay() + 6) % 7) - (WEEKS - 1) * 7);
    const out = [];
    for (let i = 0; i < WEEKS * 7; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      out.push({ key: dayKey(d), n: days[dayKey(d)] || 0, future: d > end });
    }
    return out;
  }, [days]);
  const max = Math.max(10, ...cells.map((c) => c.n));
  return (
    <div className="overflow-x-auto">
      <div className="grid w-max grid-flow-col grid-rows-7 gap-1" role="img" aria-label="Lịch luyện tập 18 tuần gần đây">
        {cells.map((c, i) => (
          <motion.span
            key={c.key}
            initial={{ opacity: 0, scale: 0.4 }}
            animate={{ opacity: c.future ? 0.15 : 1, scale: 1 }}
            transition={{ delay: i * 0.003 }}
            className="h-3.5 w-3.5 rounded-[3px] border border-line/60"
            style={{ background: c.n ? `color-mix(in oklab, var(--brand) ${Math.round(25 + (c.n / max) * 75)}%, var(--surface))` : "var(--surface-2)" }}
            title={`${c.key.split("-").reverse().join("/")}: ${c.n} câu`}
          />
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">Mỗi ô là một ngày, màu càng đậm là càng nhiều câu.</p>
    </div>
  );
}

function KanaBoard({ script, stats, color }) {
  const rows = script.sections[0].rows;
  return (
    <div>
      <h3 className="mb-2 font-semibold">
        {script.name}{" "}
        <span className="font-jp text-sm font-normal text-muted" lang="ja">
          {script.jp}
        </span>
      </h3>
      <div className="grid grid-cols-5 gap-1">
        {rows.flatMap((r) =>
          [...r.items, ...Array(5 - r.items.length).fill(null)].map((it, i) =>
            it ? (
              <span
                key={it.key}
                className="flex aspect-square items-center justify-center rounded-md border border-line bg-surface font-jp text-lg"
                style={masteryStyle(stats[it.key], color)}
                title={`${it.jp} ${it.romaji}`}
                lang="ja"
              >
                {it.jp}
              </span>
            ) : (
              <span key={`${r.id}-e${i}`} />
            ),
          ),
        )}
      </div>
    </div>
  );
}

function Metric({ label, value, suffix, decimals }) {
  return (
    <div className="panel p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-3xl font-extrabold">
        <CountUp value={value} suffix={suffix} decimals={decimals} />
      </p>
    </div>
  );
}

function RoadmapSummary() {
  const [data, setData] = useState(null);
  useEffect(() => {
    api
      .get("/learning/my-roadmap")
      .then(setData)
      .catch(() => setData(false));
  }, []);
  if (!data) return null;
  const lessons = (data.milestones || []).flatMap((m) => m.lessons || []);
  const done = lessons.filter((l) => l.is_completed).length;
  return (
    <section className="panel mt-8 flex flex-wrap items-center justify-between gap-4 p-5">
      <div className="flex items-center gap-3">
        <LineMark level={data.level || "N5"} />
        <div>
          <p className="font-semibold">{data.title || "Lộ trình của tôi"}</p>
          <p className="text-sm text-muted">
            Đã qua {done}/{lessons.length} ga
          </p>
        </div>
      </div>
      <Link to="/hoc" className="btn btn-ghost">
        Mở lộ trình
      </Link>
    </section>
  );
}

export default function StatsPage() {
  const { user, isLoggedIn } = useAuth();
  const p = useProgress(user?.id);
  const learnedAll = countLearned(p, "");
  const acc = p.totals.answers ? (p.totals.correct / p.totals.answers) * 100 : 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <BackBar className="mb-5">
        <Crumb last>Tiến độ</Crumb>
      </BackBar>
      <h1 className="text-4xl font-extrabold tracking-tight">Tiến độ</h1>
      <p className="mt-2 text-muted">
        {isLoggedIn ? "Số liệu luyện tập lưu trên trình duyệt này theo tài khoản của bạn." : "Bạn đang xem tiến độ của khách trên trình duyệt này."}
      </p>

      {isLoggedIn && <RoadmapSummary />}

      <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Metric label="Chuỗi ngày học" value={dayStreak(p)} suffix=" ngày" />
        <Metric label="Câu đã trả lời" value={p.totals.answers} />
        <Metric label="Tỉ lệ đúng" value={acc} suffix="%" decimals={0} />
        <Metric label="Mục đã thuộc" value={learnedAll} />
      </div>

      <section className="mt-10 grid gap-8 lg:grid-cols-[1fr_1.2fr]">
        <div>
          <h2 className="text-xl font-bold">Lịch luyện tập</h2>
          <div className="panel mt-3 p-4">
            <Heatmap days={p.days} />
          </div>
          <h2 className="mt-8 text-xl font-bold">Kanji và từ vựng</h2>
          <div className="panel mt-3 divide-y divide-line">
            {["kanji", "vocab"].map((type) => (
              <div key={type} className="p-4">
                <p className="mb-2 font-semibold">{DOJO_NAMES[type]}</p>
                <div className="grid gap-2">
                  {Object.entries(TOTALS[type]).map(([lv, total]) => {
                    const n = countLearned(p, `${type}:${lv}-`);
                    return (
                      <div key={lv} className="grid grid-cols-[2.5rem_1fr_5.5rem] items-center gap-3 text-sm">
                        <LineMark level={lv} className="h-6 min-w-6 text-[0.65rem]" />
                        <span className="h-2 overflow-hidden rounded-full bg-line/70">
                          <motion.span
                            className="block h-full rounded-full"
                            style={{ background: lineColor(lv) }}
                            initial={{ width: 0 }}
                            whileInView={{ width: `${(n / total) * 100}%` }}
                            viewport={{ once: true }}
                            transition={{ duration: 0.9 }}
                          />
                        </span>
                        <span className="text-right tabular-nums text-muted">
                          {n}/{total}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
        <div>
          <h2 className="text-xl font-bold">Bảng Kana</h2>
          <p className="text-sm text-muted">Ô càng đậm là chữ càng thuộc.</p>
          <div className="panel mt-3 grid gap-6 p-4 sm:grid-cols-2">
            <KanaBoard script={KANA.h} stats={p.items} color="var(--color-n5)" />
            <KanaBoard script={KANA.k} stats={p.items} color="var(--color-n4)" />
          </div>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-bold">
          Thành tích{" "}
          <span className="text-base font-normal text-muted">
            {Object.keys(p.achievements).length}/{ACHIEVEMENTS.length}
          </span>
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ACHIEVEMENTS.map((a) => {
            const at = p.achievements[a.id];
            return (
              <div
                key={a.id}
                className={`flex items-center gap-3 rounded-2xl border p-4 ${at ? "border-brand/60 bg-brand-soft" : "border-line bg-surface opacity-70"}`}
              >
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${at ? "bg-brand text-on-brand" : "bg-surface-2 text-muted"}`}
                >
                  {at ? <AchievementIcon name={a.icon} /> : <Lock size={18} />}
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold">{a.name}</span>
                  <span className="block text-sm text-muted">{a.desc}</span>
                  {at && <span className="block text-xs text-brand">Đạt ngày {new Date(at).toLocaleDateString("vi-VN")}</span>}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-bold">Lượt luyện gần đây</h2>
        {p.sessions.length ? (
          <ul className="panel mt-3 divide-y divide-line">
            {p.sessions.slice(0, 8).map((s) => (
              <li key={s.at} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <span>
                  <span className="font-medium">
                    {DOJO_NAMES[s.dojo]}, {MODES[s.mode]?.name.toLowerCase()}
                  </span>
                  <span className="block text-sm text-muted">{new Date(s.at).toLocaleString("vi-VN")}</span>
                </span>
                <span className="flex items-center gap-4">
                  <span className="tabular-nums">
                    {s.correct}/{s.total} câu
                  </span>
                  <Link to={s.url} className="text-sm font-semibold text-brand hover:underline">
                    Chạy lại
                  </Link>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="panel mt-3 p-6 text-center">
            <p className="text-muted">Chưa có lượt luyện nào.</p>
            <Link to="/luyen-tap" className="btn btn-primary mt-4">
              Bắt đầu luyện tập
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
