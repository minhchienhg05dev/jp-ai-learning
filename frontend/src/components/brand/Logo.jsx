// Logo Ekigo: biển ga tròn trên đường ray, chấm đỏ "bạn đang ở đây", dải 5 màu tuyến N5 -> N1 ở chân.
// Màu lấy theo theme (brand, on-brand, stamp, n5..n1) nên hợp mọi giao diện; bản tĩnh ở public/favicon.svg.
import { motion } from "motion/react";
import { BRAND } from "../../brand";

const LINES = ["var(--n5)", "var(--n4)", "var(--n3)", "var(--n2)", "var(--n1)"];

export function LogoMark({ size = 40, animate = false, className = "", title }) {
  const draw = animate
    ? { initial: { pathLength: 0, opacity: 0 }, animate: { pathLength: 1, opacity: 1 }, transition: { duration: 0.7, ease: "easeInOut" } }
    : {};
  const pop = (delay) =>
    animate ? { initial: { scale: 0.6, opacity: 0 }, animate: { scale: 1, opacity: 1 }, transition: { delay, type: "spring", bounce: 0.2, duration: 0.4 } } : {};
  const slide = animate
    ? { initial: { scaleX: 0 }, animate: { scaleX: 1 }, transition: { duration: 0.5, ease: [0.2, 0.7, 0.2, 1] } }
    : {};
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <rect width="48" height="48" rx="12" fill="var(--brand)" />
      <motion.rect x="5" y="20.5" width="38" height="5" rx="2.5" fill="var(--on-brand)" style={{ originX: 0 }} {...slide} />
      <circle cx="24" cy="23" r="10.5" fill="var(--brand)" />
      <motion.circle cx="24" cy="23" r="10.5" fill="none" stroke="var(--on-brand)" strokeWidth="4.5" {...draw} />
      <motion.circle cx="24" cy="23" r="3.6" fill="var(--stamp)" stroke="var(--on-brand)" strokeWidth="1.1" style={{ originX: "24px", originY: "23px" }} {...pop(0.55)} />
      {LINES.map((c, i) => (
        <motion.rect
          key={c}
          x={7 + i * 7}
          y="37.5"
          width="6"
          height="3.5"
          rx="1.75"
          fill={c}
          {...(animate ? { initial: { opacity: 0, y: 4 }, animate: { opacity: 1, y: 0 }, transition: { delay: 0.35 + i * 0.07 } } : {})}
        />
      ))}
    </svg>
  );
}

export function Wordmark({ className = "", sub = true }) {
  return (
    <span className={`leading-none ${className}`}>
      <span className="flex items-baseline gap-1.5">
        <span className="text-[1.15em] font-extrabold tracking-tight text-ink">{BRAND.name}</span>
        <span className="font-jp text-[0.7em] font-bold text-brand">{BRAND.jp}</span>
      </span>
      {sub && <span className="mt-1 block text-[0.62em] font-medium text-muted">{BRAND.descriptor}</span>}
    </span>
  );
}

export default function Logo({ size = 36, animate = false, sub = true, className = "" }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark size={size} animate={animate} />
      <Wordmark sub={sub} />
    </span>
  );
}
