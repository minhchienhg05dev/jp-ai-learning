// Thông báo nổi ở giữa đáy màn hình: trồi lên từ dưới và rút xuống đúng đường cũ (vào đâu ra đó), lớp kính mờ.
import { AnimatePresence, motion } from "motion/react";
import { CircleAlert, CircleCheck, Info, X } from "lucide-react";
import { dismiss, useToasts } from "../lib/toast";

const ICON = { ok: CircleCheck, err: CircleAlert, info: Info };
const COLOR = { ok: "var(--ok)", err: "var(--err)", info: "var(--brand)" };

export default function Toaster() {
  const toasts = useToasts();
  return (
    <div className="pointer-events-none fixed bottom-4 left-1/2 z-[90] flex w-[min(92vw,24rem)] -translate-x-1/2 flex-col gap-2" role="status" aria-live="polite">
      <AnimatePresence>
        {toasts.map((t) => {
          const Icon = ICON[t.kind];
          return (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98, transition: { duration: 0.16, ease: [0.23, 1, 0.32, 1] } }}
              transition={{ type: "spring", bounce: 0, duration: 0.35 }}
              className="material-thick pointer-events-auto flex items-center gap-3 overflow-hidden rounded-2xl py-3 pl-3.5 pr-2"
            >
              <Icon size={20} style={{ color: COLOR[t.kind] }} className="shrink-0" />
              <p className="flex-1 text-sm">{t.message}</p>
              <button onClick={() => dismiss(t.id)} className="rounded-full p-1.5 text-muted transition-colors hover:bg-[var(--hairline)] hover:text-ink" aria-label="Đóng">
                <X size={14} />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
