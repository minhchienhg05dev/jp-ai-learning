// Hiệu ứng dùng chung, theo nguyên tắc Apple Design (WWDC "Designing Fluid Interfaces") và Emil Kowalski:
// - Mặc định dùng spring tắt hẳn (bounce 0): mượt, không nảy, ngắt giữa chừng được.
// - Chỉ nảy nhẹ (bounce ~0.2) khi chính thao tác có quán tính (kéo, vuốt, ném).
// - Vào / ra: ease-out mạnh, dưới 300ms; không phóng to từ 0; hiện lần lượt cách nhau 30-80ms.
// Tất cả tự tắt khi người dùng bật "giảm hiệu ứng" (MotionConfig trong Layout).
import { animate, useInView, useReducedMotion, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";

export const EASE_OUT = [0.23, 1, 0.32, 1];
export const EASE_IN_OUT = [0.77, 0, 0.175, 1];
export const EASE_DRAWER = [0.32, 0.72, 0, 1];

/** Spring mặc định cho giao diện: tắt hẳn, không vượt đích. */
export const SPRING = { type: "spring", bounce: 0, duration: 0.35 };
/** Spring có quán tính: chỉ dùng sau thao tác kéo / vuốt. */
export const SPRING_MOMENTUM = { type: "spring", bounce: 0.2, duration: 0.4 };
/** Thanh chỉ báo trượt giữa các tab (layoutId). */
export const SPRING_TAB = { type: "spring", bounce: 0, duration: 0.3 };

// Hiện dần khi cuộn tới: quãng ngắn, nhanh, chỉ một lần
export function Reveal({ children, delay = 0, y = 8, className = "", as = "div" }) {
  const M = motion[as];
  return (
    <M
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -8% 0px" }}
      transition={{ duration: 0.3, delay, ease: EASE_OUT }}
    >
      {children}
    </M>
  );
}

// Danh sách hiện lần lượt từng mục
export function Stagger({ children, className = "", gap = 0.04, as = "div" }) {
  const M = motion[as];
  return (
    <M
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "0px 0px -8% 0px" }}
      variants={{ hidden: {}, show: { transition: { staggerChildren: gap } } }}
    >
      {children}
    </M>
  );
}

export const staggerItem = {
  hidden: { opacity: 0, y: 6 },
  show: { opacity: 1, y: 0, transition: { duration: 0.28, ease: EASE_OUT } },
};

// Số tự đếm lên khi xuất hiện (số dùng chữ số đều nhau để không nhảy)
export function CountUp({ value, duration = 0.8, format = (n) => Math.round(n).toLocaleString("vi-VN"), className = "" }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? value : 0);
  useEffect(() => {
    if (!inView) return;
    if (reduce) return setShown(value);
    const ctl = animate(0, value, { duration, ease: EASE_OUT, onUpdate: setShown });
    return () => ctl.stop();
  }, [inView, value, duration, reduce]);
  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {format(shown)}
    </span>
  );
}

// Trước đây thẻ nghiêng theo con trỏ. Nay chỉ nổi nhẹ khi rê chuột và lún khi nhấn: hiệu ứng trang trí
// lặp lại hàng chục lần mỗi ngày làm giao diện rối và chậm (giữ tên để các trang cũ không phải sửa).
// eslint-disable-next-line no-unused-vars
export function TiltCard({ children, className = "", max, ...rest }) {
  return (
    <div className={`lift ${className}`} {...rest}>
      {children}
    </div>
  );
}
