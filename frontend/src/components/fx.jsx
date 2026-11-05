// Hiệu ứng dùng chung. Tất cả tự tắt khi người dùng bật "giảm hiệu ứng" (MotionConfig trong Layout).
import { animate, motion, useInView, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";

// Hiện dần khi cuộn tới
export function Reveal({ children, delay = 0, y = 16, className = "", as = "div" }) {
  const M = motion[as];
  return (
    <M
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.5, delay, ease: [0.2, 0.7, 0.2, 1] }}
    >
      {children}
    </M>
  );
}

// Danh sách hiện lần lượt từng mục
export function Stagger({ children, className = "", gap = 0.06, as = "div" }) {
  const M = motion[as];
  return (
    <M
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.15 }}
      variants={{ hidden: {}, show: { transition: { staggerChildren: gap } } }}
    >
      {children}
    </M>
  );
}

export const staggerItem = {
  hidden: { opacity: 0, y: 14, scale: 0.98 },
  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.4, ease: [0.2, 0.7, 0.2, 1] } },
};

// Số tự đếm lên khi xuất hiện
export function CountUp({ value, duration = 1.1, format = (n) => Math.round(n).toLocaleString("vi-VN"), className = "" }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? value : 0);
  useEffect(() => {
    if (!inView) return;
    if (reduce) return setShown(value);
    const ctl = animate(0, value, { duration, ease: "easeOut", onUpdate: setShown });
    return () => ctl.stop();
  }, [inView, value, duration, reduce]);
  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {format(shown)}
    </span>
  );
}

// Thẻ nghiêng nhẹ theo con trỏ, có vệt sáng
export function TiltCard({ children, className = "", max = 6, ...rest }) {
  const reduce = useReducedMotion();
  const x = useMotionValue(0.5);
  const y = useMotionValue(0.5);
  const rx = useSpring(useTransform(y, [0, 1], [max, -max]), { stiffness: 250, damping: 20 });
  const ry = useSpring(useTransform(x, [0, 1], [-max, max]), { stiffness: 250, damping: 20 });
  const glowOpacity = useSpring(0, { stiffness: 200, damping: 25 });
  const glow = useTransform([x, y], ([a, b]) => `radial-gradient(420px circle at ${a * 100}% ${b * 100}%, color-mix(in srgb, var(--brand) 16%, transparent), transparent 60%)`);
  if (reduce) return <div className={className} {...rest}>{children}</div>;
  return (
    <motion.div
      className={`relative [transform-style:preserve-3d] ${className}`}
      style={{ rotateX: rx, rotateY: ry, transformPerspective: 900 }}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        x.set((e.clientX - r.left) / r.width);
        y.set((e.clientY - r.top) / r.height);
      }}
      onPointerEnter={() => glowOpacity.set(1)}
      onPointerLeave={() => {
        x.set(0.5);
        y.set(0.5);
        glowOpacity.set(0);
      }}
      {...rest}
    >
      <motion.span className="pointer-events-none absolute inset-0 rounded-[inherit]" style={{ background: glow, opacity: glowOpacity }} aria-hidden="true" />
      {children}
    </motion.div>
  );
}
