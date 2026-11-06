// Danh sách điều kiện mật khẩu (BR01), tích xanh dần khi gõ. Dùng ở Đăng ký, Đặt lại mật khẩu, Đổi mật khẩu.
import { AnimatePresence, motion } from "motion/react";
import { Check, Circle } from "lucide-react";
import { passwordChecks } from "./passwordRules";

export default function PasswordChecklist({ password, email = "" }) {
  const checks = passwordChecks(password, email);
  const passed = checks.filter((c) => c.ok).length;
  return (
    <div className="-mt-2 mb-4">
      <div className="mb-2 flex h-1.5 gap-1" aria-hidden="true">
        {checks.map((c, i) => (
          <motion.span
            key={c.label}
            className="flex-1 rounded-full"
            animate={{ backgroundColor: i < passed ? (passed === checks.length ? "var(--ok)" : "var(--brand)") : "var(--line)" }}
          />
        ))}
      </div>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
        {checks.map((c) => (
          <li key={c.label} className={`flex items-center gap-1.5 transition-colors ${c.ok ? "text-ok" : "text-muted"}`}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={String(c.ok)} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0 }}>
                {c.ok ? <Check size={12} strokeWidth={3} /> : <Circle size={10} />}
              </motion.span>
            </AnimatePresence>
            {c.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

export const passwordOk = (password, email = "") => passwordChecks(password, email).every((c) => c.ok);
