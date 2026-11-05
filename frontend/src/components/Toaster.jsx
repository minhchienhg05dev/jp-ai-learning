// Khung hiện thông báo nổi ở góc dưới, trượt vào như biển báo ga.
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
              initial={{ opacity: 0, y: 24, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 40, transition: { duration: 0.2 } }}
              className="pointer-events-auto flex items-center gap-3 overflow-hidden rounded-xl border border-line bg-surface py-3 pl-3 pr-2 shadow-lg"
              style={{ borderLeft: `4px solid ${COLOR[t.kind]}` }}
            >
              <Icon size={20} style={{ color: COLOR[t.kind] }} className="shrink-0" />
              <p className="flex-1 text-sm">{t.message}</p>
              <button onClick={() => dismiss(t.id)} className="rounded p-1 text-muted hover:text-ink" aria-label="Đóng">
                <X size={14} />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
