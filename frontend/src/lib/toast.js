// Thông báo nổi ngắn ("Đã lưu", "Có lỗi..."). Gọi toast("Đã lưu") hoặc toast.error("..."); <Toaster /> nằm trong Layout.
import { useSyncExternalStore } from "react";

let items = [];
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn());
let seq = 0;

function push(message, kind = "ok", ms = 2600) {
  const id = ++seq;
  items = [...items, { id, message, kind }];
  emit();
  setTimeout(() => dismiss(id), ms);
  return id;
}

export function dismiss(id) {
  items = items.filter((t) => t.id !== id);
  emit();
}

export const toast = Object.assign((m) => push(m, "ok"), {
  error: (m) => push(m, "err", 4000),
  info: (m) => push(m, "info"),
});

export function useToasts() {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => items,
  );
}
