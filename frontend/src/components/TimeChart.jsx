// Biểu đồ theo ngày dùng chung cho trang quản trị: đường (line) hoặc cột chồng (bar).
// Một trục y, lưới mờ, nét mảnh; rê chuột / chạm để xem số của từng ngày; nhiều chuỗi thì có chú thích.
import { motion } from "motion/react";
import { useMemo, useRef, useState } from "react";

const W = 640;
const H = 200;
const PAD = { l: 34, r: 22, t: 12, b: 24 };

function niceMax(v) {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v));
  return Math.ceil(v / p / (v / p > 5 ? 2 : 1)) * p * (v / p > 5 ? 2 : 1);
}

const fmtDay = (d) => new Date(`${d}T00:00:00`).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" });

/**
 * data: [{day: "2026-11-01", ...}]
 * series: [{key, label, color}]  (bar: cột chồng theo thứ tự; line: mỗi chuỗi một đường)
 */
export default function TimeChart({ data, series, kind = "line", title, height = H, unit = "" }) {
  const [hover, setHover] = useState(null);
  const box = useRef(null);
  const n = data.length;
  const plotW = W - PAD.l - PAD.r;
  const plotH = height - PAD.t - PAD.b;
  const max = useMemo(
    () => niceMax(Math.max(1, ...data.map((d) => (kind === "bar" ? series.reduce((s, x) => s + (d[x.key] || 0), 0) : Math.max(...series.map((x) => d[x.key] || 0)))))),
    [data, series, kind],
  );
  const x = (i) => PAD.l + (n === 1 ? plotW / 2 : (plotW * i) / (n - 1));
  const bw = Math.max(2, Math.min(18, plotW / n - 2));
  const bx = (i) => PAD.l + (plotW * (i + 0.5)) / n;
  const y = (v) => PAD.t + plotH - (v / max) * plotH;
  const ticks = [0, max / 2, max];
  const labelEvery = Math.ceil(n / 7);

  const onMove = (e) => {
    const r = box.current.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const i = kind === "bar" ? Math.floor(((px - PAD.l) / plotW) * n) : Math.round(((px - PAD.l) / plotW) * (n - 1));
    setHover(i >= 0 && i < n ? i : null);
  };
  const hx = hover == null ? 0 : kind === "bar" ? bx(hover) : x(hover);

  return (
    <figure className="relative">
      {(title || series.length > 1) && (
        <figcaption className="mb-2 flex flex-wrap items-center justify-between gap-2">
          {title && <span className="text-sm font-semibold">{title}</span>}
          {series.length > 1 && (
            <span className="flex flex-wrap gap-3 text-xs text-muted">
              {series.map((s) => (
                <span key={s.key} className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-sm" style={{ background: s.color }} /> {s.label}
                </span>
              ))}
            </span>
          )}
        </figcaption>
      )}
      <svg
        ref={box}
        viewBox={`0 0 ${W} ${height}`}
        className="w-full touch-none select-none"
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
        role="img"
        aria-label={title}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeDasharray={t ? "2 4" : undefined} />
            <text x={PAD.l - 6} y={y(t) + 3} textAnchor="end" fontSize="10" fill="var(--muted)">
              {Math.round(t)}
            </text>
          </g>
        ))}
        {data.map((d, i) =>
          i % labelEvery === 0 || i === n - 1 ? (
            <text key={d.day} x={kind === "bar" ? bx(i) : x(i)} y={height - 6} textAnchor="middle" fontSize="10" fill="var(--muted)">
              {fmtDay(d.day)}
            </text>
          ) : null,
        )}

        {kind === "bar" &&
          data.map((d, i) => {
            let acc = 0;
            return series.map((s, k) => {
              const v = d[s.key] || 0;
              if (!v) return null;
              const top = y(acc + v);
              const h = y(acc) - top - (acc ? 1 : 0); // khe 1px giữa các đoạn chồng
              acc += v;
              const isTop = series.slice(k + 1).every((z) => !(d[z.key] || 0));
              return (
                <motion.rect
                  key={`${d.day}-${s.key}`}
                  x={bx(i) - bw / 2}
                  width={bw}
                  y={top}
                  height={Math.max(1, h)}
                  rx={isTop ? Math.min(3, bw / 2) : 0}
                  fill={s.color}
                  opacity={hover == null || hover === i ? 1 : 0.45}
                  initial={{ scaleY: 0 }}
                  animate={{ scaleY: 1 }}
                  transition={{ delay: i * 0.012, duration: 0.4 }}
                  style={{ transformOrigin: `0px ${y(0)}px` }}
                />
              );
            });
          })}

        {kind === "line" &&
          series.map((s) => {
            const pts = data.map((d, i) => [x(i), y(d[s.key] || 0)]);
            const path = pts.map((p, i) => `${i ? "L" : "M"}${p[0]},${p[1]}`).join(" ");
            const area = `${path} L${x(n - 1)},${y(0)} L${x(0)},${y(0)} Z`;
            return (
              <g key={s.key}>
                {series.length === 1 && (
                  <motion.path d={area} fill={s.color} initial={{ opacity: 0 }} animate={{ opacity: 0.12 }} transition={{ duration: 0.8 }} />
                )}
                <motion.path
                  d={path}
                  fill="none"
                  stroke={s.color}
                  strokeWidth="2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 1, ease: "easeOut" }}
                />
              </g>
            );
          })}

        {hover != null && (
          <g pointerEvents="none">
            <line x1={hx} x2={hx} y1={PAD.t} y2={PAD.t + plotH} stroke="var(--muted)" strokeDasharray="3 3" />
            {kind === "line" &&
              series.map((s) => (
                <circle key={s.key} cx={hx} cy={y(data[hover][s.key] || 0)} r="4.5" fill={s.color} stroke="var(--surface)" strokeWidth="2" />
              ))}
          </g>
        )}
      </svg>
      {hover != null && (
        <div
          className="pointer-events-none absolute top-6 z-10 min-w-32 rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-lg"
          style={{ left: `${(hx / W) * 100}%`, transform: `translateX(${hx > W * 0.6 ? "-105%" : "8%"})` }}
        >
          <p className="mb-1 font-semibold">{new Date(`${data[hover].day}T00:00:00`).toLocaleDateString("vi-VN", { weekday: "short", day: "2-digit", month: "2-digit" })}</p>
          {series.map((s) => (
            <p key={s.key} className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-muted">
                <span className="size-2 rounded-sm" style={{ background: s.color }} /> {s.label}
              </span>
              <b className="tabular-nums text-ink">
                {(data[hover][s.key] || 0).toLocaleString("vi-VN")}
                {unit}
              </b>
            </p>
          ))}
        </div>
      )}
    </figure>
  );
}
