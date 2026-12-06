// Lộ trình của tôi (UC07)
// Trang được vẽ như bản đồ một chuyến tàu:
//   1. Hành trình JLPT: 5 tuyến N5 -> N1, đoàn tàu đứng ở tuyến đang học.
//   2. Số liệu nhanh: ga đã qua, phần đã học, điểm kiểm tra, thời gian dự kiến.
//   3. Ga tiếp theo: 4 bước của bài (Từ vựng -> Kanji -> Ngữ pháp -> Kiểm tra), bấm thẳng vào bước cần học.
//   4. Sơ đồ tuyến: từng chặng, từng ga; ga đã qua có dấu 済, ga đang học nhấp nháy, ga khoá màu xám.
// Bài chữ cái (kind = "kana", chặng Nhập môn đầu tuyến N5) không có 4 bước: bấm vào là mở màn học chữ cái;
// thẻ ga tiếp theo của chặng này có thêm lối vào "Chữ cần ôn" và test bỏ qua chặng.
import { motion } from "motion/react";
import {
  BookOpen,
  Check,
  ChevronRight,
  ClipboardCheck,
  Flag,
  Gauge,
  Languages,
  Lock,
  PenLine,
  TrainFront,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import BackBar, { Crumb } from "../../components/BackButton";
import {
  LINES,
  LineMark,
  StationCode,
  Stamp,
  lineColor,
} from "../../components/transit";
import { api } from "../../lib/api";
import { invalidate, prefetch, refresh, useApi } from "../../lib/cache";
import { toast } from "../../lib/toast";
import { PageState } from "./LessonShell";
import PlanPanel from "./PlanPanel";

const LEVELS = ["N5", "N4", "N3", "N2", "N1"];
const stationNumber = (code, fallback) => {
  const kana = /_K(\d+)/.exec(code || "")?.[1];
  if (kana) return `K${kana}`; // ga chữ cái K01 - K10, không trùng số với bài thường
  return Number(/_L(\d+)/.exec(code || "")?.[1]) || fallback;
};
const isKana = (l) => l.kind === "kana";
const lessonHref = (l) => (isKana(l) ? `/hoc/chu-cai/${l.id}` : `/hoc/bai/${l.id}`);
const pct = (x) => Math.round(x * 100);

// 4 bước của một bài, theo thứ tự nên học
const STEPS = [
  {
    key: "vocab",
    label: "Từ vựng",
    path: "tu-vung",
    icon: Languages,
    done: (l) => l.vocab_done,
  },
  {
    key: "kanji",
    label: "Kanji",
    path: "kanji",
    icon: PenLine,
    done: (l) => l.kanji_done,
  },
  {
    key: "grammar",
    label: "Ngữ pháp",
    path: "ngu-phap",
    icon: BookOpen,
    done: (l) => l.grammar_done,
  },
  {
    key: "quiz",
    label: "Kiểm tra",
    path: "kiem-tra",
    icon: ClipboardCheck,
    done: (l) => l.is_completed,
  },
];
// Bài chữ cái: qua bài kiểm tra thì tính đủ 4 phần
const stepsDone = (l) =>
  isKana(l) ? (l.is_completed ? 4 : 0) : STEPS.filter((s) => s.done(l)).length;
const nextStep = (l) => STEPS.find((s) => !s.done(l)) || STEPS[3];

// ---------------------------------------------------------------- 1. Hành trình JLPT
function Journey({ level, ratio, catalog, lines }) {
  const cur = LEVELS.indexOf(level);
  const byLevel = Object.fromEntries((catalog || []).map((r) => [r.level, r]));
  // lines: tiến độ của chính người học ở từng tuyến (/learning/roadmaps). Chưa tải xong thì đoán theo vị trí tuyến.
  const lineBy = Object.fromEntries((lines || []).map((r) => [r.level, r]));
  // vị trí đoàn tàu: giữa các ga cấp độ, nhích dần theo tiến độ tuyến hiện tại
  const trainAt = ((cur + Math.min(ratio, 0.999)) / (LEVELS.length - 1)) * 100;

  return (
    <div className="panel p-4 sm:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-bold">Hành trình JLPT của bạn</h2>
        <p className="hidden text-sm text-muted sm:block">
          N5 → N1, mỗi cấp là một tuyến tàu
        </p>
      </div>
      <div className="relative mx-auto mt-4 pb-1 pt-9">
        {/* đường ray nối tâm 5 ga (tâm cột đầu ở 10%, cột cuối ở 90%): đoạn đã đi tô màu, đoạn chưa đi màu xám */}
        <div className="absolute left-[10%] right-[10%] top-[calc(2.25rem+1.25rem)] h-2 -translate-y-1/2">
          <div className="absolute inset-0 rounded-full bg-line" />
          {/* màu ray đổi theo từng tuyến; phần chưa đi bị che bằng clip-path */}
          <motion.div
            className="absolute inset-0 rounded-full"
            style={{
              background: `linear-gradient(90deg, ${LEVELS.map((lv, i) => `${lineColor(lv)} ${i * 25}% ${(i + 1) * 25}%`).join(", ")})`,
            }}
            initial={{ clipPath: "inset(0 100% 0 0)" }}
            animate={{ clipPath: `inset(0 ${100 - trainAt}% 0 0)` }}
            transition={{ duration: 1.1, ease: [0.2, 0.7, 0.2, 1] }}
          />
          <motion.div
            className="absolute top-1/2 z-20 -translate-x-1/2 -translate-y-[calc(100%+1.5rem)]"
            initial={{ left: "0%" }}
            animate={{ left: `${trainAt}%` }}
            transition={{ duration: 1.1, ease: [0.2, 0.7, 0.2, 1] }}
            aria-hidden="true"
          >
            <span className="flex items-center gap-1 rounded-full bg-ink px-2 py-0.5 text-[0.7rem] font-semibold text-surface shadow">
              <TrainFront size={13} /> Bạn ở đây
            </span>
          </motion.div>
        </div>
        <ol className="relative grid grid-cols-5">
          {LEVELS.map((lv, i) => {
            const line = lineBy[lv];
            const state =
              i === cur
                ? "current"
                : lines
                  ? line?.is_completed
                    ? "done"
                    : "next"
                  : i < cur
                    ? "done"
                    : "next";
            const info = line || byLevel[lv];
            return (
              <li key={lv} className="flex flex-col items-center text-center">
                <span
                  className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-full border-4 text-sm font-bold ${
                    state === "next" ? "bg-surface text-muted" : "text-on-line"
                  }`}
                  style={{
                    borderColor:
                      state === "next" ? "var(--color-line)" : lineColor(lv),
                    background: state === "next" ? undefined : lineColor(lv),
                    boxShadow:
                      state === "current"
                        ? `0 0 0 4px var(--surface), 0 0 0 6px ${lineColor(lv)}`
                        : undefined,
                  }}
                >
                  {state === "done" ? <Check size={18} strokeWidth={3} /> : lv}
                </span>
                <span
                  className={`mt-3 text-xs font-semibold leading-tight sm:text-sm ${state === "next" ? "text-muted" : ""}`}
                >
                  {LINES[lv].sub}
                </span>
                <span className="text-[0.7rem] leading-tight text-muted sm:text-xs">
                  {state === "current"
                    ? `Đang học · ${pct(ratio)}%`
                    : state === "done"
                      ? "Đã xong"
                      : line?.joined && line.lesson_count
                        ? `Đã đi ${line.done_count}/${line.lesson_count} ga`
                        : info?.lesson_count
                          ? `${info.lesson_count} bài · đang chờ`
                          : "Sắp mở"}
                </span>
                {info?.estimated_weeks && state !== "done" && (
                  <span className="hidden text-[0.7rem] text-muted sm:block">
                    khoảng {info.estimated_weeks} tuần
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

// Đổi tuyến: tiến độ từng tuyến giữ nguyên, đổi qua lại được; bài tuyến cũ vẫn mở để ôn.
function useSwitchLine() {
  const [busy, setBusy] = useState("");
  const start = async (line) => {
    const name = LINES[line.level]?.name || line.title;
    if (!window.confirm(`Chuyển sang ${name}? Tiến độ tuyến hiện tại vẫn được giữ, bạn có thể quay lại bất cứ lúc nào.`)) return;
    setBusy(line.code);
    try {
      await api.post(`/learning/roadmaps/${line.code}/start`);
      invalidate("/progress"); // trang Tiến độ tính theo tuyến đang học
      refresh("/learning/"); // lộ trình, danh sách tuyến, kế hoạch học
      toast(`Đã chuyển sang ${name}`);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy("");
    }
  };
  return { busy, start };
}

// Lý do chưa lên được tuyến: cần xong 80% ga của tuyến ngay dưới (backend tính, xem learning/service.py)
const needText = (l) =>
  l.need
    ? `Cần xong ${l.need.required}/${l.need.total} ga tuyến ${l.need.level} (bạn đang ${l.need.done}/${l.need.total})`
    : "";

function LineSwitcher({ lines, busy, onStart }) {
  const others = (lines || []).filter((l) => !l.is_active && l.lesson_count > 0);
  if (!others.length) return null;
  const blocked = others.filter((l) => !l.can_start);
  return (
    <div className="panel mt-3 flex flex-wrap items-center gap-3 p-4">
      <div className="min-w-[12rem] flex-1">
        <p className="font-semibold">Đổi tuyến</p>
        <p className="text-sm text-muted">Tiến độ từng tuyến được giữ nguyên, bài đã học vẫn mở để ôn.</p>
      </div>
      {others.map((l) => (
        <button
          key={l.code}
          type="button"
          onClick={() => onStart(l)}
          disabled={Boolean(busy) || !l.can_start}
          title={l.can_start ? undefined : needText(l)}
          className="btn btn-ghost gap-2 py-2 text-sm"
        >
          <LineMark level={l.level} />
          {busy === l.code ? "Đang chuyển..." : LINES[l.level]?.name || l.title}
          <span className="text-muted tabular-nums">
            {l.joined ? `${l.done_count}/${l.lesson_count}` : `${l.lesson_count} bài`}
          </span>
        </button>
      ))}
      {blocked.length > 0 && (
        <p className="w-full text-sm text-muted">
          {blocked.map((l) => `${LINES[l.level]?.name || l.title}: ${needText(l).toLowerCase()}`).join(". ")}.{" "}
          Đã vững rồi?{" "}
          <Link to="/danh-gia-nang-luc" className="font-medium text-brand hover:underline">
            Làm test đầu vào
          </Link>{" "}
          để bỏ qua các ga đã vững.
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- 2. Số liệu nhanh
function Ring({ value, color }) {
  const r = 22;
  const c = 2 * Math.PI * r;
  return (
    <svg
      viewBox="0 0 56 56"
      className="h-14 w-14 -rotate-90"
      aria-hidden="true"
    >
      <circle
        cx="28"
        cy="28"
        r={r}
        fill="none"
        stroke="var(--color-line)"
        strokeWidth="6"
      />
      <motion.circle
        cx="28"
        cy="28"
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray={c}
        initial={{ strokeDashoffset: c }}
        animate={{ strokeDashoffset: c * (1 - value) }}
        transition={{ duration: 1, ease: "easeOut" }}
      />
    </svg>
  );
}

function Stat({ label, value, sub, ring, color }) {
  return (
    <div className="panel flex items-center gap-4 p-4">
      {ring != null && <Ring value={ring} color={color} />}
      <div className="min-w-0">
        <p className="text-sm text-muted">{label}</p>
        <p className="text-2xl font-bold tabular-nums leading-tight">{value}</p>
        {sub && <p className="truncate text-xs text-muted">{sub}</p>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- 3. Ga tiếp theo
function KanaNextStop({ level, lesson, number }) {
  const color = lineColor(level);
  const { data: review } = useApi("/kana/review");
  const due = review?.due?.length || 0;
  return (
    <div
      className="panel relative overflow-hidden p-5 sm:p-6"
      style={{ borderColor: color, borderWidth: 2 }}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <StationCode level={level} number={number} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold" style={{ color }}>
              Ga tiếp theo · Bảng chữ cái
            </p>
            <p className="text-xl font-bold sm:text-2xl">{lesson.title}</p>
            <p className="mt-0.5 text-sm text-muted">
              Xem chữ, nghe, tập viết, đọc từ rồi làm bài kiểm tra ngắn.
            </p>
          </div>
        </div>
        <Link
          to={lessonHref(lesson)}
          className="btn btn-primary w-full justify-center sm:w-auto"
        >
          Học chữ cái <ChevronRight size={18} />
        </Link>
      </div>
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t border-line pt-3 text-sm">
        <Link to="/hoc/chu-cai/on-tap" className="font-medium text-brand hover:underline">
          Chữ cần ôn{due ? ` (${due})` : ""}
        </Link>
        <Link to="/hoc/chu-cai/kiem-tra" className="font-medium text-muted hover:text-brand hover:underline">
          Đã biết chữ? Làm test bỏ qua
        </Link>
      </div>
    </div>
  );
}

function NextStop({ level, lesson, number }) {
  if (isKana(lesson))
    return <KanaNextStop level={level} lesson={lesson} number={number} />;
  const color = lineColor(level);
  const step = nextStep(lesson);
  const base = `/hoc/bai/${lesson.id}`;
  return (
    <div
      className="panel relative overflow-hidden p-5 sm:p-6"
      style={{ borderColor: color, borderWidth: 2 }}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <StationCode level={level} number={number} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold" style={{ color }}>
              Ga tiếp theo
            </p>
            <p className="text-xl font-bold sm:text-2xl">{lesson.title}</p>
            {lesson.description && (
              <p className="mt-0.5 text-sm text-muted">{lesson.description}</p>
            )}
          </div>
        </div>
        <Link
          to={`${base}/${step.path}`}
          className="btn btn-primary w-full justify-center sm:w-auto"
        >
          Học tiếp: {step.label} <ChevronRight size={18} />
        </Link>
      </div>

      {/* 4 bước của bài, nối với nhau như các ga nhỏ */}
      <ol className="mt-6 grid grid-cols-4 gap-1">
        {STEPS.map((s, i) => {
          const done = s.done(lesson);
          const isNext = s.key === step.key && !done;
          const Icon = s.icon;
          return (
            <li
              key={s.key}
              className="relative flex flex-col items-center text-center"
            >
              {i > 0 && (
                <span
                  className="absolute right-1/2 top-5 h-1 w-full -translate-y-1/2"
                  style={{
                    background: STEPS[i - 1].done(lesson)
                      ? color
                      : "var(--color-line)",
                  }}
                  aria-hidden="true"
                />
              )}
              <Link
                to={`${base}/${s.path}`}
                className="group relative z-10 flex flex-col items-center"
                aria-label={`${s.label}${done ? ", đã xong" : ""}`}
              >
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-full border-[3px] transition-transform group-hover:scale-110 ${
                    done
                      ? "text-on-line"
                      : isNext
                        ? "bg-surface"
                        : "bg-surface text-muted"
                  }`}
                  style={{
                    borderColor: done || isNext ? color : "var(--color-line)",
                    background: done ? color : undefined,
                    color: isNext ? color : undefined,
                  }}
                >
                  {done ? (
                    <Check size={18} strokeWidth={3} />
                  ) : (
                    <Icon size={18} />
                  )}
                </span>
                <span
                  className={`mt-2 text-sm ${done || isNext ? "font-semibold" : "text-muted"}`}
                >
                  {s.label}
                </span>
                <span className="text-xs text-muted">
                  {s.key === "quiz" && lesson.best_ratio != null
                    ? `Cao nhất ${pct(lesson.best_ratio)}%`
                    : done
                      ? "Xong"
                      : isNext
                        ? "Học tiếp"
                        : ""}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

// ---------------------------------------------------------------- 4. Sơ đồ tuyến
function Segments({ lesson, color }) {
  return (
    <span
      className="flex gap-1"
      aria-label={`Đã học ${stepsDone(lesson)}/4 phần`}
    >
      {STEPS.map((s) => (
        <span
          key={s.key}
          title={s.label}
          className="h-1.5 w-7 rounded-full"
          style={{ background: s.done(lesson) ? color : "var(--color-line)" }}
        />
      ))}
    </span>
  );
}

function StationNode({ state, color, still = false }) {
  return (
    <span
      className="relative z-10 flex h-9 w-9 items-center justify-center"
      aria-hidden="true"
    >
      {state === "current" && !still && (
        <span
          className="absolute inset-0 animate-ping rounded-full opacity-30"
          style={{ background: color }}
        />
      )}
      <span
        className={`relative flex h-8 w-8 items-center justify-center rounded-full border-4 ${
          state === "done"
            ? "text-on-line"
            : state === "locked"
              ? "bg-surface text-muted"
              : "bg-surface"
        }`}
        style={{
          borderColor: state === "locked" ? "var(--color-line)" : color,
          background: state === "done" ? color : undefined,
          boxShadow:
            state === "current"
              ? `0 0 0 3px var(--platform), 0 0 0 5px ${color}`
              : undefined,
        }}
      >
        {state === "done" ? (
          <Check size={15} strokeWidth={3.5} />
        ) : state === "locked" ? (
          <Lock size={13} />
        ) : null}
      </span>
    </span>
  );
}

function Station({ lesson, level, number, state, prevTitle, isLast }) {
  const color = lineColor(level);
  const card = (
    <div
      className={`flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border p-3.5 transition-colors sm:p-4 ${
        state === "locked"
          ? "border-dashed border-line"
          : state === "current"
            ? "bg-surface shadow-sm"
            : "border-line bg-surface hover:border-[color:var(--hover)]"
      }`}
      style={{
        "--hover": color,
        borderColor: state === "current" ? color : undefined,
      }}
    >
      <span className="hidden sm:inline-flex">
        <StationCode
          level={level}
          number={number}
          size="sm"
          muted={state === "locked"}
        />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2">
          <p
            className={`font-semibold ${state === "locked" ? "text-muted" : ""}`}
          >
            {lesson.title}
          </p>
          {state === "current" && (
            <span
              className="rounded-md px-1.5 py-0.5 text-[0.7rem] font-bold text-on-line"
              style={{ background: color }}
            >
              Bạn đang ở đây
            </span>
          )}
        </div>
        {state === "locked" ? (
          <p className="text-sm text-muted">
            Mở khi qua ga {prevTitle ? `“${prevTitle}”` : "trước"}
          </p>
        ) : isKana(lesson) ? (
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
            <span>Bảng chữ cái · xem, nghe, viết, đọc</span>
            {lesson.best_ratio != null && (
              <span>· Kiểm tra cao nhất {pct(lesson.best_ratio)}%</span>
            )}
          </div>
        ) : (
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
            <Segments lesson={lesson} color={color} />
            <span>{stepsDone(lesson)}/4 phần</span>
            {lesson.best_ratio != null && (
              <span>· Kiểm tra cao nhất {pct(lesson.best_ratio)}%</span>
            )}
          </div>
        )}
      </div>
      {state === "done" ? (
        <Stamp
          caption={
            lesson.best_ratio != null ? `${pct(lesson.best_ratio)}%` : undefined
          }
        />
      ) : state === "current" ? (
        <ChevronRight className="text-muted" />
      ) : null}
    </div>
  );
  return (
    <motion.li
      className="relative grid grid-cols-[2.25rem_1fr] gap-x-3"
      initial={{ opacity: 0, x: -10 }}
      whileInView={{ opacity: 1, x: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.35 }}
    >
      {/* đoạn ray nối xuống ga sau */}
      {!isLast && (
        <span
          className="absolute left-[calc(1.125rem-3px)] top-9 bottom-0 w-1.5"
          style={{
            background:
              state === "done"
                ? color
                : `repeating-linear-gradient(180deg, var(--color-line) 0 8px, transparent 8px 14px)`,
          }}
          aria-hidden="true"
        />
      )}
      <div className="flex justify-center pt-3">
        <StationNode state={state} color={color} />
      </div>
      <div className="pb-4">
        {state === "locked" ? (
          card
        ) : (
          <Link to={lessonHref(lesson)}>{card}</Link>
        )}
      </div>
    </motion.li>
  );
}

function Legend({ color }) {
  const item = (node, text) => (
    <span className="inline-flex items-center gap-2">
      {node}
      {text}
    </span>
  );
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
      {item(<StationNode state="done" color={color} />, "Đã qua ga")}
      {item(<StationNode state="current" color={color} still />, "Đang học")}
      {item(<StationNode state="locked" color={color} />, "Còn khoá")}
    </div>
  );
}

// ---------------------------------------------------------------- trang
export default function MyRoadmapPage() {
  const { data: roadmap, error, loading } = useApi("/learning/my-roadmap");
  const { data: catalog } = useApi("/catalog/roadmaps");
  const { data: lines } = useApi("/learning/roadmaps");
  const { busy, start } = useSwitchLine();

  // Tải trước bài đang học và tối đa 2 bài đã mở kế tiếp, lần lượt từng bài: bấm vào là hiện ngay.
  // Không tải trước mọi bài đã mở cùng lúc: hàng chục request dồn sang Supabase làm nghẽn mạng,
  // các trang khác (Ôn tập...) phải xếp hàng và có request bị ngắt (lỗi 500). Bài cũ mở lần đầu tải bình thường.
  useEffect(() => {
    const all = roadmap?.milestones.flatMap((m) => m.lessons) || [];
    const from = all.findIndex((l) => l.is_unlocked && !l.is_completed);
    if (from < 0) return undefined;
    const soon = all.slice(from).filter((l) => l.is_unlocked).slice(0, 3);
    let stop = false;
    (async () => {
      for (const l of soon) {
        if (stop) return;
        await prefetch(isKana(l) ? `/kana/lessons/${l.id}` : `/learning/lessons/${l.id}`);
      }
    })();
    return () => {
      stop = true;
    };
  }, [roadmap]);

  if (loading || error) return <PageState loading={loading} error={error} />;

  const level = roadmap.level;
  const color = lineColor(level);
  const all = roadmap.milestones.flatMap((m) => m.lessons);
  const done = all.filter((l) => l.is_completed).length;
  const partsDone = all.reduce((n, l) => n + stepsDone(l), 0);
  const scored = all.filter((l) => l.best_ratio != null);
  const avgScore = scored.length
    ? scored.reduce((n, l) => n + l.best_ratio, 0) / scored.length
    : null;
  const ratio = all.length ? partsDone / (all.length * 4) : 0;
  const next = all.find((l) => l.is_unlocked && !l.is_completed);
  const weeks = catalog?.find(
    (r) => r.id === roadmap.id || r.code === roadmap.code,
  )?.estimated_weeks;
  const nextLevel = LEVELS[LEVELS.indexOf(level) + 1];
  const nextLine = lines?.find((l) => l.level === nextLevel && l.lesson_count > 0);
  const finished = all.length > 0 && done === all.length;

  let index = 0;
  let prevTitle = null;

  return (
    <section className="mx-auto max-w-4xl px-4 py-8">
      <BackBar className="mb-5">
        <Crumb last>Lộ trình của tôi</Crumb>
      </BackBar>

      <div className="flex flex-wrap items-center gap-3">
        <LineMark level={level} />
        <h1 className="text-3xl font-extrabold tracking-tight">
          {roadmap.title}
        </h1>
      </div>
      {roadmap.description && (
        <p className="mt-1 max-w-prose text-muted">{roadmap.description}</p>
      )}

      <div className="mt-6" data-tour="hoc-hanh-trinh">
        <Journey level={level} ratio={ratio} catalog={catalog} lines={lines} />
        <LineSwitcher lines={lines} busy={busy} onStart={start} />
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3" data-tour="hoc-so-lieu">
        <Stat
          label="Ga đã qua"
          value={`${done}/${all.length}`}
          sub={`${pct(all.length ? done / all.length : 0)}% tuyến ${level}`}
          ring={all.length ? done / all.length : 0}
          color={color}
        />
        <Stat
          label="Phần đã học"
          value={`${partsDone}/${all.length * 4}`}
          sub="Mỗi bài 4 phần"
          ring={ratio}
          color={color}
        />
        <Stat
          label="Điểm kiểm tra trung bình"
          value={avgScore == null ? "--" : `${pct(avgScore)}%`}
          sub={
            weeks
              ? `Cả tuyến dự kiến khoảng ${weeks} tuần`
              : "Cần từ 80% để qua ga"
          }
        />
      </div>

      {done === 0 && all.length > 1 && (
        <Link
          to="/danh-gia-nang-luc"
          className="group mt-4 flex items-center gap-4 rounded-2xl border border-dashed border-brand/60 bg-brand-soft/40 p-4 transition-colors hover:bg-brand-soft"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand text-on-brand transition-transform group-hover:-rotate-6">
            <Gauge size={22} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Đã biết tiếng Nhật rồi?</span>
            <span className="block text-sm text-muted">Làm test đầu vào 20 - 30 câu để bỏ qua các ga bạn đã vững.</span>
          </span>
          <ChevronRight className="text-muted transition-transform group-hover:translate-x-1" />
        </Link>
      )}

      <div className="mt-6" data-tour="hoc-ga-tiep">
        {next ? (
          <NextStop
            level={level}
            lesson={next}
            number={stationNumber(next.code, all.indexOf(next) + 1)}
          />
        ) : (
          all.length > 0 && (
            <div className="panel flex flex-wrap items-center gap-4 p-5">
              <Flag style={{ color }} />
              <p className="flex-1 font-medium">
                Bạn đã qua mọi ga hiện có trên tuyến này. Bài mới sẽ được mở
                thêm.
              </p>
            </div>
          )
        )}
      </div>

      <div className="mt-6" data-tour="hoc-ke-hoach">
        <PlanPanel />
      </div>

      {/* Sơ đồ tuyến */}
      <div className="mt-10 flex flex-wrap items-end justify-between gap-3" data-tour="hoc-so-do">
        <div>
          <h2 className="text-xl font-bold">Sơ đồ tuyến {level}</h2>
          <p className="text-sm text-muted">
            Học đủ 3 phần rồi làm bài kiểm tra, đạt ngưỡng của chặng thì ga sau
            tự mở.
          </p>
        </div>
        <Legend color={color} />
      </div>

      <div className="mt-5 space-y-6">
        {roadmap.milestones.map((m, mi) => {
          const mDone = m.lessons.filter((l) => l.is_completed).length;
          return (
            <div key={m.id} className="panel p-4 sm:p-5">
              <div className="mb-4 flex flex-wrap items-center gap-3">
                <span
                  className="rounded-md px-2 py-1 text-xs font-bold text-on-line"
                  style={{ background: color }}
                >
                  Chặng {m.order_no ?? mi + 1}
                </span>
                <h3 className="flex-1 font-bold">
                  {m.title.replace(/^(Chặng|Nhập môn)\s*\d+\s*[-:·]\s*/i, "")}
                </h3>
                <span className="text-sm text-muted tabular-nums">
                  {mDone}/{m.lessons.length} ga · qua ga khi đúng từ{" "}
                  {pct(m.pass_ratio)}%
                </span>
              </div>
              {m.lessons.length === 0 ? (
                <p className="rounded-xl border border-dashed border-line p-4 text-sm text-muted">
                  Chặng này đang được biên soạn.
                </p>
              ) : (
                <ol>
                  {m.lessons.map((l, li) => {
                    index += 1;
                    const state = l.is_completed
                      ? "done"
                      : l.is_unlocked
                        ? "current"
                        : "locked";
                    const el = (
                      <Station
                        key={l.id}
                        lesson={l}
                        level={level}
                        number={stationNumber(l.code, index)}
                        state={state}
                        prevTitle={prevTitle}
                        isLast={li === m.lessons.length - 1}
                      />
                    );
                    prevTitle = l.title;
                    return el;
                  })}
                </ol>
              )}
            </div>
          );
        })}

        {/* Ga cuối tuyến: đổi sang tuyến tiếp theo */}
        {nextLevel && (
          <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-dashed border-line p-5">
            <LineMark
              level={nextLevel}
              className={finished ? "" : "opacity-50"}
            />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                Ga đổi tuyến: {LINES[nextLevel].name}
              </p>
              <p className="text-sm text-muted">
                {!nextLine
                  ? `${LINES[nextLevel].name} (${LINES[nextLevel].sub}) đang được biên soạn.`
                  : finished
                    ? `Bạn đã qua hết các ga tuyến ${level}. Lên tàu ${LINES[nextLevel].name} để học tiếp.`
                    : nextLine.can_start
                      ? `Bạn đã đủ điều kiện lên ${LINES[nextLevel].name}. Tiến độ tuyến ${level} vẫn được giữ, quay lại lúc nào cũng được.`
                      : `${needText(nextLine)} để lên ${LINES[nextLevel].name}. Đã vững rồi thì làm test đầu vào để bỏ qua các ga đã vững.`}
              </p>
            </div>
            {nextLine ? (
              <button
                type="button"
                onClick={() => start(nextLine)}
                disabled={Boolean(busy) || !nextLine.can_start}
                className={`btn ${nextLine.can_start ? "btn-primary" : "btn-ghost"}`}
              >
                {busy === nextLine.code ? "Đang chuyển..." : `Lên tàu ${LINES[nextLevel].name}`}
              </button>
            ) : (
              <Link to={`/lo-trinh`} className="btn btn-ghost">
                Xem các tuyến
              </Link>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
