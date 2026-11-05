// Màn chào khi mở web lần đầu trong phiên: logo tự vẽ, rồi mờ dần. Không chặn thao tác, tắt khi giảm hiệu ứng.
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { BRAND } from "../../brand";
import { motionReduced } from "../../lib/prefs";
import { LogoMark } from "./Logo";

const KEY = "ekigo_splash";

function shouldShow() {
  try {
    if (motionReduced() || sessionStorage.getItem(KEY)) return false;
    sessionStorage.setItem(KEY, "1");
    return true;
  } catch {
    return false;
  }
}

export default function Splash() {
  const [show, setShow] = useState(shouldShow);
  useEffect(() => {
    if (!show) return;
    const t = setTimeout(() => setShow(false), 1300);
    return () => clearTimeout(t);
  }, [show]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="pointer-events-none fixed inset-0 z-[100] flex flex-col items-center justify-center bg-platform"
          exit={{ opacity: 0, transition: { duration: 0.45 } }}
          aria-hidden="true"
        >
          <LogoMark size={96} animate />
          <motion.p
            className="mt-5 text-3xl font-extrabold tracking-tight text-ink"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
          >
            {BRAND.name} <span className="font-jp text-xl text-brand">{BRAND.jp}</span>
          </motion.p>
          <motion.p className="mt-1 text-sm text-muted" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.75 }}>
            {BRAND.tagline}
          </motion.p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
