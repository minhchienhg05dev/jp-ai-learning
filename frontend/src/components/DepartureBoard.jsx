// Bảng giờ tàu (発車標) chữ LED ở trang chủ: mỗi tuyến JLPT là một chuyến tàu, chữ lật vào lúc mở trang,
// dòng chữ chạy bên dưới giới thiệu từ vựng N5 có nghĩa tiếng Việt.
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { LINES } from "./transit";

const LED_LINE = { N5: "#5ff0a0", N4: "#6cc8ff", N3: "#ffb547", N2: "#c9a6ff", N1: "#ff6b7d" };

// Chữ lật từng ký tự như bảng lật cơ học
function Flap({ text, delay = 0, className = "", lang, style }) {
  const reduce = useReducedMotion();
  return (
    <span className={className} lang={lang} aria-label={text} style={style}>
      {[...text].map((ch, i) => (
        <motion.span
          key={i}
          aria-hidden="true"
          className="inline-block origin-top"
          initial={reduce ? false : { rotateX: -90, opacity: 0 }}
          animate={{ rotateX: 0, opacity: 1 }}
          transition={{ delay: delay + i * 0.035, duration: 0.32, ease: [0.3, 1.4, 0.5, 1] }}
        >
          {ch === " " ? " " : ch}
        </motion.span>
      ))}
    </span>
  );
}

function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  return (
    <span className="font-led text-2xl text-led tabular-nums" aria-label={`Bây giờ là ${hh} giờ ${mm}`}>
      {hh}
      <span className="led-blink">:</span>
      {mm}
    </span>
  );
}

export default function DepartureBoard({ roadmaps, words = [] }) {
  // Font chữ LED chỉ dùng ở bảng này nên nạp riêng
  useEffect(() => {
    import("@fontsource/dotgothic16/400.css");
  }, []);
  const rows = Object.entries(LINES).map(([level, line]) => {
    const r = roadmaps?.find((x) => x.level === level);
    return { level, line, count: r?.lesson_count || 0, open: Boolean(r && r.lesson_count) };
  });
  const ticker = words.length
    ? words.map((w) => `${w.w}（${w.r}）${w.vi}`).join("　◆　")
    : "次は 日本語 にほんご Tiếng Nhật　◆　Lên tàu từ ga N5";

  return (
    <div
      className="overflow-hidden rounded-2xl border border-[#232a36] bg-board text-[#e8e2d4] shadow-[0_30px_60px_-30px_rgba(0,0,0,0.65)]"
      role="region"
      aria-label="Bảng giờ tàu các tuyến JLPT"
    >
      <div className="flex items-center justify-between gap-3 border-b border-[#1d232e] bg-board-2 px-4 py-3 sm:px-5">
        <div className="flex items-baseline gap-3">
          <span className="font-led text-lg text-led" lang="ja">
            発車標
          </span>
          <span className="text-sm text-[#9aa3b2]">Bảng giờ tàu</span>
        </div>
        <Clock />
      </div>

      <div className="px-2 py-2 sm:px-3" style={{ perspective: 600 }}>
        <div className="grid grid-cols-[4.5rem_1fr_auto] gap-x-3 px-2 py-1.5 text-xs text-[#7d8698] sm:grid-cols-[5.5rem_1fr_5rem_6.5rem]">
          <span>Loại tàu</span>
          <span>Tuyến</span>
          <span className="hidden sm:block">Số ga</span>
          <span className="text-right sm:text-left">Trạng thái</span>
        </div>
        {rows.map((r, i) => (
          <div
            key={r.level}
            className="grid grid-cols-[4.5rem_1fr_auto] items-center gap-x-3 border-t border-[#161b24] px-2 py-2.5 sm:grid-cols-[5.5rem_1fr_5rem_6.5rem]"
          >
            <Flap
              text={r.line.kind}
              lang="ja"
              delay={0.2 + i * 0.14}
              className="font-led text-xl sm:text-2xl"
              style={{ color: LED_LINE[r.level] }}
            />
            <span className="flex min-w-0 items-baseline gap-2">
              <Flap text={r.level} delay={0.25 + i * 0.14} className="font-led text-xl text-led sm:text-2xl" />
              <span className="truncate text-sm text-[#cfc6b4] sm:text-base">{r.line.sub}</span>
            </span>
            <span className="hidden font-led text-lg text-[#e8e2d4] tabular-nums sm:block">{r.count ? `${r.count} ga` : "--"}</span>
            <span className="text-right sm:text-left">
              {r.open ? (
                <span className="inline-flex flex-col leading-tight">
                  <span className="font-led text-base text-led-green" lang="ja">
                    運行中
                  </span>
                  <span className="text-[0.7rem] text-[#8fbf9f]">Đang chạy</span>
                </span>
              ) : (
                <span className="inline-flex flex-col leading-tight">
                  <span className="font-led text-base text-led-dim" lang="ja">
                    準備中
                  </span>
                  <span className="text-[0.7rem] text-[#9099ab]">Sắp mở</span>
                </span>
              )}
            </span>
          </div>
        ))}
      </div>

      <div className="relative overflow-hidden border-t border-[#1d232e] bg-board-2 py-2.5" aria-hidden="true">
        <div className="led-marquee flex w-max whitespace-nowrap">
          {[0, 1].map((k) => (
            <span key={k} className="pr-12 text-[0.95rem] text-led">
              <span className="font-led" lang="ja">
                次は
              </span>
              {"\u3000"}
              {ticker}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
