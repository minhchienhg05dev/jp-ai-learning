// Thành phần dùng chung trong khu luyện tập: biểu tượng thành tích, bảng Kana tô theo mức thuộc, số đếm chạy.
import {
  Award,
  BookOpen,
  CalendarCheck,
  CalendarRange,
  Check,
  CheckCheck,
  Flag,
  Headphones,
  Hourglass,
  Keyboard,
  Languages,
  Library,
  Medal,
  Moon,
  Mountain,
  MousePointerClick,
  PenLine,
  Repeat,
  Rocket,
  Shuffle,
  Sunrise,
  Target,
  Timer,
  TrainFront,
  Zap,
} from "lucide-react";
import { animate, useInView } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { mastery } from "./progress";

const ICONS = {
  TrainFront,
  Check,
  CheckCheck,
  Zap,
  Rocket,
  Target,
  Timer,
  Hourglass,
  Languages,
  Award,
  PenLine,
  Flag,
  Mountain,
  BookOpen,
  Library,
  CalendarCheck,
  CalendarRange,
  Medal,
  Shuffle,
  Headphones,
  Moon,
  Sunrise,
};

export function AchievementIcon({ name, size = 22, className = "" }) {
  const Icon = ICONS[name] || Award;
  return <Icon size={size} className={className} />;
}

export const MODE_ICONS = {
  pick: MousePointerClick,
  reverse: Repeat,
  input: Keyboard,
  "reverse-input": PenLine,
  listen: Headphones,
};

// Màu ô theo mức thuộc: chưa học thì nhạt, thuộc dần thì đậm màu tuyến
export function masteryStyle(st, color = "var(--color-n5)") {
  const m = mastery(st);
  if (!st) return {};
  return {
    background: `color-mix(in oklab, ${color} ${Math.round(12 + m * 58)}%, var(--surface))`,
    borderColor: `color-mix(in oklab, ${color} ${Math.round(30 + m * 60)}%, var(--line))`,
  };
}

// Số chạy từ 0 lên giá trị khi xuất hiện trên màn hình
export function CountUp({ value, suffix = "", decimals = 0 }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true });
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!inView) return;
    const controls = animate(0, value, { duration: 1, ease: [0.2, 0.7, 0.2, 1], onUpdate: setShown });
    return () => controls.stop();
  }, [inView, value]);
  return (
    <span ref={ref} className="tabular-nums">
      {shown.toLocaleString("vi-VN", { maximumFractionDigits: decimals, minimumFractionDigits: decimals })}
      {suffix}
    </span>
  );
}

// Một hàng Kana dạng nút bật tắt, mỗi ô tô theo mức thuộc
export function KanaRowButton({ row, selected, onToggle, stats, color }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={selected}
      className={`group flex w-full items-center gap-1.5 rounded-xl border-2 p-1.5 text-left transition-[transform,background-color,border-color,box-shadow,color] duration-150 active:scale-[0.98] ${
        selected ? "border-brand bg-brand-soft" : "border-transparent hover:border-line"
      }`}
    >
      <span
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition-colors ${
          selected ? "border-brand bg-brand text-on-brand" : "border-line"
        }`}
        aria-hidden="true"
      >
        {selected && <Check size={14} strokeWidth={3} />}
      </span>
      <span className="grid flex-1 grid-cols-5 gap-1.5">
        {row.items.map((it) => (
          <span
            key={it.key}
            className="flex aspect-square min-w-0 flex-col items-center justify-center rounded-lg border border-line bg-surface leading-none"
            style={masteryStyle(stats[it.key], color)}
            title={`${it.jp} ${it.romaji}`}
          >
            <span className="font-jp text-xl sm:text-2xl" lang="ja">
              {it.jp}
            </span>
            <span className="mt-1 text-[0.65rem] text-muted">{it.romaji}</span>
          </span>
        ))}
      </span>
    </button>
  );
}
