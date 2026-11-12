// Hướng dẫn sử dụng dạng "spotlight": làm tối trang, khoét sáng đúng phần đang giới thiệu, khung chú thích đi kèm.
// - Lần đầu vào web: tour giới thiệu chung (thanh menu, giao diện, tài khoản). Lần đầu mở trang lớn: tour riêng của trang.
// - Nút "?" trên thanh đầu trang mở lại tour của trang đang xem.
// - Phím: → tiếp, ← quay lại, Esc đóng. Theo dõi vị trí phần tử khi cuộn / đổi cỡ cửa sổ; giảm chuyển động khi người dùng chọn.
import { motion, useReducedMotion } from "motion/react";
import { CircleHelp } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import { usePrefs } from "../../lib/prefs";
import { api } from "../../lib/api";
import { isSeen, markSeen, mergeSeen, seenIds, setSeenSync, startTour, stopTour, useActiveTour } from "../../lib/tour";
import { EASE_OUT } from "../fx";
import { SITE_TOUR, SITE_TOUR_PAGES, TOURS, pageTourId } from "./tours";

const PAD = 6;
const GAP = 12;
const MARGIN = 16;
const EASE = "cubic-bezier(0.23, 1, 0.32, 1)";

function findTarget(target) {
  if (!target) return null;
  for (const el of document.querySelectorAll(`[data-tour="${target}"]`)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden") return el;
  }
  return null;
}

const sameRect = (a, b) => a && b && a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height;

/** Nút "?" trên thanh đầu trang. */
export function TourButton() {
  const { pathname } = useLocation();
  return (
    <button
      data-tour="huong-dan"
      onClick={() => startTour(pageTourId(pathname) || SITE_TOUR)}
      className="rounded-full p-2 text-muted transition-[color,background-color,transform] duration-150 hover:bg-[var(--hairline)] hover:text-ink active:scale-95"
      aria-label="Hướng dẫn sử dụng trang này"
      title="Hướng dẫn sử dụng"
    >
      <CircleHelp size={20} />
    </button>
  );
}

export default function TourHost() {
  const active = useActiveTour();
  const { isLoggedIn } = useAuth();
  const { pathname } = useLocation();

  // đăng nhập: lấy danh sách đã xem từ tài khoản, gửi lên những gì máy này đã xem; từ giờ xem xong là lưu lên
  const [synced, setSynced] = useState(!isLoggedIn);
  useEffect(() => {
    if (!isLoggedIn) {
      setSeenSync(null);
      setSynced(true);
      return;
    }
    let alive = true;
    setSynced(false);
    api
      .get("/profile/tours")
      .then((r) => {
        mergeSeen(r?.seen);
        const local = seenIds().filter((id) => !(r?.seen || []).includes(id));
        if (local.length) api.put("/profile/tours", { seen: local }).catch(() => {});
      })
      .catch(() => {})
      .finally(() => alive && setSynced(true));
    setSeenSync({
      seen: (id) => api.put("/profile/tours", { seen: [id] }).catch(() => {}),
      reset: () => api.put("/profile/tours", { seen: [], reset: true }).catch(() => {}),
    });
    return () => {
      alive = false;
    };
  }, [isLoggedIn]);

  // tự mở tour ở lần đầu: giới thiệu chung trước, rồi tới tour riêng của từng trang
  useEffect(() => {
    if (active || !synced) return;
    const t = setTimeout(() => {
      let id = null;
      if (!isSeen(SITE_TOUR) && SITE_TOUR_PAGES.includes(pathname)) id = SITE_TOUR;
      else if (isSeen(SITE_TOUR)) {
        const p = pageTourId(pathname);
        if (p && !isSeen(p)) id = p;
      }
      if (id) startTour(id, { auto: true });
    }, 900);
    return () => clearTimeout(t);
  }, [pathname, active, synced]);

  const end = useCallback(
    (completed) => {
      if (!active) return;
      markSeen(active.id);
      stopTour();
      // xong phần giới thiệu chung thì nối sang hướng dẫn của trang đang mở
      if (completed && active.id === SITE_TOUR) {
        const p = pageTourId(window.location.pathname);
        if (p && !isSeen(p)) setTimeout(() => startTour(p, { auto: true }), 350);
      }
    },
    [active],
  );

  if (!active || !TOURS[active.id]) return null;
  return <Runner key={active.key} id={active.id} auto={active.auto} ctx={{ isLoggedIn }} onEnd={end} onAbort={stopTour} />;
}

function Runner({ id, auto, ctx, onEnd, onAbort }) {
  const def = TOURS[id];
  const prefs = usePrefs();
  const systemReduce = useReducedMotion();
  const reduce = prefs.motion === "reduce" || systemReduce;
  const { pathname } = useLocation();
  const startPath = useRef(pathname);
  const [steps, setSteps] = useState(null);
  const [i, setI] = useState(0);
  const [el, setEl] = useState(null);
  const [rect, setRect] = useState(null);
  const [vp, setVp] = useState({ w: window.innerWidth, h: window.innerHeight });
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [moving, setMoving] = useState(false);
  const popRef = useRef(null);
  const primaryRef = useRef(null);
  const dirRef = useRef(1);

  // chờ trang vẽ xong phần tử đầu tiên (tối đa 3 giây), rồi bỏ các bước không có phần tử trên trang này
  useEffect(() => {
    const all = def.steps(ctx).filter(Boolean);
    const firstTarget = all.find((s) => s.target)?.target;
    let tries = 0;
    let timer;
    const check = () => {
      if (firstTarget && !findTarget(firstTarget) && tries++ < 30) {
        timer = setTimeout(check, 100);
        return;
      }
      const ok = all.filter((s) => !s.target || findTarget(s.target));
      if (!ok.some((s) => s.target)) return auto ? onAbort() : onEnd(false);
      setSteps(ok);
    };
    check();
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // rời trang giữa chừng thì đóng tour
  useEffect(() => {
    if (pathname !== startPath.current) onEnd(false);
  }, [pathname, onEnd]);

  const step = steps?.[i];

  // tìm phần tử của bước hiện tại, cuộn cho thấy; phần tử biến mất thì đi tiếp theo hướng đang đi
  useEffect(() => {
    if (!step) return;
    if (!step.target) {
      setEl(null);
      setRect(null);
      return;
    }
    const found = findTarget(step.target);
    if (!found) {
      const n = i + dirRef.current;
      if (n < 0 || n >= steps.length) onEnd(n >= steps.length);
      else setI(n);
      return;
    }
    setEl(found);
    const r = found.getBoundingClientRect();
    const inHeader = !!found.closest("header");
    const top = inHeader ? 0 : 120;
    if (inHeader || r.top < top || r.bottom > window.innerHeight - 220) {
      found.scrollIntoView({ block: inHeader ? "nearest" : "center", inline: "center", behavior: reduce ? "auto" : "smooth" });
    }
  }, [step, i, steps, reduce, onEnd]);

  // theo dõi vị trí phần tử mỗi khung hình (cuộn, đổi cỡ, nội dung xê dịch)
  useEffect(() => {
    let raf;
    const loop = () => {
      if (el) {
        const r = el.getBoundingClientRect();
        const next = { top: Math.round(r.top), left: Math.round(r.left), width: Math.round(r.width), height: Math.round(r.height) };
        setRect((cur) => (sameRect(cur, next) ? cur : next));
      }
      setVp((cur) => (cur.w === window.innerWidth && cur.h === window.innerHeight ? cur : { w: window.innerWidth, h: window.innerHeight }));
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, [el]);

  // chỉ trượt mượt khi đổi bước; lúc cuộn trang thì bám sát, không trễ
  useEffect(() => {
    if (reduce) return;
    setMoving(true);
    const t = setTimeout(() => setMoving(false), 380);
    return () => clearTimeout(t);
  }, [i, reduce]);

  useLayoutEffect(() => {
    const node = popRef.current;
    if (!node) return;
    const measure = () => setSize((s) => (s.w === node.offsetWidth && s.h === node.offsetHeight ? s : { w: node.offsetWidth, h: node.offsetHeight }));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(node);
    return () => ro.disconnect();
  }, [steps]);

  // giữ tiêu điểm trong khung chú thích; trả lại tiêu điểm cũ khi đóng
  useEffect(() => {
    const prev = document.activeElement;
    return () => prev?.focus?.({ preventScroll: true });
  }, []);
  useEffect(() => {
    primaryRef.current?.focus({ preventScroll: true });
  }, [i, steps]);

  const go = useCallback(
    (d) => {
      if (!steps) return;
      const n = i + d;
      dirRef.current = d;
      if (n >= steps.length) onEnd(true);
      else if (n >= 0) setI(n);
    },
    [i, steps, onEnd],
  );

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onEnd(false);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        go(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        go(-1);
      } else if (e.key === "Tab") {
        const items = [...(popRef.current?.querySelectorAll("button") || [])];
        if (!items.length) return;
        const at = items.indexOf(document.activeElement);
        e.preventDefault();
        items[(at + (e.shiftKey ? -1 : 1) + items.length) % items.length].focus();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [go, onEnd]);

  // vị trí lỗ sáng và khung chú thích
  const hole = rect && step?.target ? { top: rect.top - PAD, left: rect.left - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2 } : { top: vp.h / 2, left: vp.w / 2, width: 0, height: 0 };
  const place = useMemo(() => {
    const w = size.w || Math.min(352, vp.w - MARGIN * 2);
    const h = size.h || 200;
    if (!rect || !step?.target) return { top: Math.max(MARGIN, vp.h / 2 - h / 2), left: vp.w / 2 - w / 2, origin: "center" };
    const mobile = vp.w < 640;
    const below = hole.top + hole.height + GAP;
    const above = hole.top - GAP - h;
    if (mobile) {
      // điện thoại: neo ở đáy màn hình, trừ khi phần đang giới thiệu nằm ở nửa dưới
      const dockTop = hole.top + hole.height / 2 > vp.h * 0.55;
      if (below + h <= vp.h - MARGIN && !dockTop) return { top: below, left: MARGIN, origin: "top center" };
      return dockTop ? { top: Math.max(MARGIN, Math.min(above, MARGIN + 60)), left: MARGIN, origin: "bottom center" } : { top: vp.h - h - MARGIN, left: MARGIN, origin: "top center" };
    }
    const left = Math.min(Math.max(MARGIN, rect.left + rect.width / 2 - w / 2), vp.w - w - MARGIN);
    if (below + h <= vp.h - MARGIN) return { top: below, left, origin: "top center" };
    if (above >= MARGIN) return { top: above, left, origin: "bottom center" };
    return { top: vp.h - h - MARGIN, left, origin: "top center" };
  }, [rect, step, vp, size, hole.top, hole.height]);

  if (!steps || !step) return null;
  const last = i === steps.length - 1;
  const slide = moving ? `top 0.36s ${EASE}, left 0.36s ${EASE}, width 0.36s ${EASE}, height 0.36s ${EASE}` : "none";

  return (
    <motion.div className="fixed inset-0 z-[80]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2, ease: EASE_OUT }}>
      {/* lớp chặn bấm nhầm vào trang phía sau */}
      <div className="absolute inset-0" aria-hidden="true" />
      {/* lỗ sáng: một ô trong suốt có bóng rất lớn phủ tối phần còn lại */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed rounded-xl"
        style={{
          ...hole,
          transition: slide,
          boxShadow: step.target
            ? "0 0 0 9999px rgb(8 10 16 / 0.58), 0 0 0 2px rgb(255 255 255 / 0.75), 0 0 0 7px color-mix(in oklab, var(--color-brand) 35%, transparent)"
            : "0 0 0 9999px rgb(8 10 16 / 0.58)",
        }}
      />
      <div
        ref={popRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-body"
        className="fixed w-[min(22rem,calc(100vw-2rem))]"
        style={{ top: place.top, left: place.left, transition: slide, visibility: size.h ? "visible" : "hidden" }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.22, ease: EASE_OUT }}
          style={{ transformOrigin: place.origin }}
          className="material-thick rounded-2xl p-5 shadow-[0_0_0_1px_var(--hairline),0_20px_50px_-12px_rgb(0_0_0/0.45)]"
        >
          <motion.div key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduce ? 0 : 0.16 }}>
            <p className="text-xs font-medium text-muted tabular-nums">
              {def.name} · {i + 1}/{steps.length}
            </p>
            <h2 id="tour-title" className="mt-1 text-lg leading-snug font-bold">
              {step.title}
            </h2>
            <p id="tour-body" className="mt-1.5 text-[0.95rem] text-muted">
              {step.body}
            </p>
          </motion.div>
          <div className="mt-4 flex items-center gap-2">
            <div className="flex gap-1" aria-hidden="true">
              {steps.map((_, k) => (
                <span key={k} className={`h-1.5 rounded-full transition-[width,background-color] duration-200 ${k === i ? "w-4 bg-brand" : "w-1.5 bg-[var(--hairline-strong)]"}`} />
              ))}
            </div>
            <span className="flex-1" />
            {i === 0 ? (
              <button onClick={() => onEnd(false)} className="rounded-full px-3 py-1.5 text-sm font-medium text-muted transition-colors hover:text-ink">
                {step.start ? "Để sau" : "Bỏ qua"}
              </button>
            ) : (
              <button onClick={() => go(-1)} className="rounded-full px-3 py-1.5 text-sm font-medium text-muted transition-colors hover:text-ink">
                Quay lại
              </button>
            )}
            <button ref={primaryRef} onClick={() => go(1)} className="btn btn-primary rounded-full px-4 py-1.5 text-sm">
              {last ? "Xong" : step.start ? "Bắt đầu" : "Tiếp"}
            </button>
          </div>
          {i > 0 && !last && (
            <button onClick={() => onEnd(false)} className="mt-2 text-xs text-muted transition-colors hover:text-ink">
              Bỏ qua hướng dẫn
            </button>
          )}
        </motion.div>
      </div>
    </motion.div>
  );
}
