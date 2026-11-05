// Thành phần giao diện "Tuyến tàu" dùng chung: mã ga, dấu ga, sơ đồ tuyến.
// Mỗi cấp JLPT là một tuyến; mỗi bài là một ga, mã ga = cấp + số thứ tự bài (N5 03).
import { motion } from "motion/react";

export const LINES = {
  N5: { name: "Tuyến N5", sub: "Nhập môn", kind: "普通", kindVi: "Tàu thường", color: "var(--color-n5)" },
  N4: { name: "Tuyến N4", sub: "Sơ cấp", kind: "快速", kindVi: "Tàu nhanh", color: "var(--color-n4)" },
  N3: { name: "Tuyến N3", sub: "Trung cấp", kind: "急行", kindVi: "Tốc hành", color: "var(--color-n3)" },
  N2: { name: "Tuyến N2", sub: "Trung cao cấp", kind: "特急", kindVi: "Tốc hành đặc biệt", color: "var(--color-n2)" },
  N1: { name: "Tuyến N1", sub: "Cao cấp", kind: "新幹線", kindVi: "Shinkansen", color: "var(--color-n1)" },
};

export const lineColor = (level) => LINES[level]?.color || "var(--color-brand)";

// Mã ga kiểu bảng số ga ở Tokyo: khung vuông viền màu tuyến, chữ cấp ở trên, số ga ở dưới
export function StationCode({ level, number, size = "md", muted = false }) {
  const s = size === "lg" ? "h-14 w-14 border-[5px]" : size === "sm" ? "h-9 w-9 border-[3px]" : "h-11 w-11 border-4";
  const num = size === "lg" ? "text-xl" : size === "sm" ? "text-sm" : "text-base";
  return (
    <span
      className={`inline-flex shrink-0 flex-col items-center justify-center rounded-lg bg-surface leading-none ${s} ${muted ? "opacity-45" : ""}`}
      style={{ borderColor: lineColor(level) }}
      aria-label={`Ga ${level} số ${number}`}
    >
      <span className="text-[0.6rem] font-semibold">{level}</span>
      <span className={`${num} font-bold tabular-nums`}>{String(number).padStart(2, "0")}</span>
    </span>
  );
}

// Biểu tượng tuyến: hình tròn màu tuyến, chữ cấp độ
export function LineMark({ level, className = "" }) {
  return (
    <span
      className={`inline-flex h-7 min-w-7 items-center justify-center rounded-full px-1.5 text-xs font-bold text-on-line ${className}`}
      style={{ background: lineColor(level) }}
    >
      {level}
    </span>
  );
}

// Dấu ga (駅スタンプ) đóng khi qua bài: con dấu mực đỏ, chữ 済 = đã xong. animate: đập dấu xuống
export function Stamp({ caption, animate = false, size = "md" }) {
  const dim = size === "lg" ? "h-24 w-24" : "h-14 w-14";
  const char = size === "lg" ? "text-3xl" : "text-lg";
  return (
    <motion.span
      initial={animate ? { scale: 2.4, opacity: 0, rotate: 8 } : false}
      animate={{ scale: 1, opacity: 1, rotate: -12 }}
      transition={{ type: "spring", stiffness: 420, damping: 18, delay: animate ? 0.15 : 0 }}
      className={`inline-flex ${dim} shrink-0 flex-col items-center justify-center rounded-full border-2 border-stamp text-stamp`}
      style={{ boxShadow: "inset 0 0 0 3px var(--surface), inset 0 0 0 4px var(--stamp)", rotate: -12 }}
      title="Đã qua ga này"
    >
      <span className={`font-jp ${char} font-bold leading-none`}>済</span>
      {caption && <span className="mt-0.5 text-[0.6rem] font-semibold leading-none">{caption}</span>}
    </motion.span>
  );
}

// Dải 5 màu tuyến, dùng làm viền nhận diện
export function LineStripe({ className = "h-1" }) {
  return (
    <div className={`flex w-full ${className}`} aria-hidden="true">
      {Object.keys(LINES).map((l) => (
        <span key={l} className="flex-1" style={{ background: lineColor(l) }} />
      ))}
    </div>
  );
}

// Một ga trên sơ đồ tuyến dọc. state: "done" | "current" | "locked" | "open"
export function StationRow({ level, state, isFirst, isLast, children }) {
  const color = lineColor(level);
  const railAbove = isFirst ? "transparent" : state === "locked" ? "var(--color-line)" : color;
  const railBelow = isLast ? "transparent" : state === "done" || state === "open" ? color : "var(--color-line)";
  return (
    <li className="grid grid-cols-[2.25rem_1fr] gap-x-3">
      <div className="relative flex justify-center" aria-hidden="true">
        <span className="absolute top-0 h-6 w-1.5" style={{ background: railAbove }} />
        <span className="absolute top-6 bottom-0 w-1.5" style={{ background: railBelow }} />
        <span
          className="relative z-10 mt-3 h-6 w-6 rounded-full border-[5px]"
          style={{
            borderColor: state === "locked" ? "var(--color-line)" : color,
            background: state === "done" ? color : "var(--surface)",
            boxShadow: state === "current" ? `0 0 0 4px var(--platform), 0 0 0 6px ${color}, 0 0 18px 4px ${color}` : undefined,
          }}
        />
        {state === "current" && (
          <span className="absolute top-3 h-6 w-6 animate-ping rounded-full opacity-40" style={{ background: color }} />
        )}
      </div>
      <div className="pb-5">{children}</div>
    </li>
  );
}
