// Báo cho giao diện biết máy chủ đang "thức dậy". Bản deploy miễn phí (Render) cho backend ngủ khi lâu không có ai dùng,
// request đầu tiên sau đó phải chờ khoảng 1 phút. Chạy ở máy (localhost) thì không bật để khỏi báo nhầm.
// Dùng: const waking = useServerWaking();   // true khi đang có request chờ lâu
import { useSyncExternalStore } from "react";

export const SLEEPY = !/\/\/(localhost|127\.0\.0\.1)(:|\/)/.test(import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api");
const SLOW_MS = 5000; // request chờ quá mức này thì hiện thông báo

let waking = false;
let pending = 0;
const listeners = new Set();
const set = (v) => {
  if (v === waking) return;
  waking = v;
  listeners.forEach((fn) => fn());
};

// Bọc quanh mỗi request: quá SLOW_MS chưa xong thì bật thông báo, có request thành công thì tắt
export async function track(run) {
  if (!SLEEPY) return run();
  pending++;
  const timer = setTimeout(() => set(true), SLOW_MS);
  try {
    const res = await run();
    if (res.ok || res.status < 500) set(false);
    return res;
  } finally {
    clearTimeout(timer);
    pending--;
    if (pending === 0 && !waking) set(false);
  }
}

export function markAwake() {
  set(false);
}

// Gọi ngay khi mở trang để máy chủ bắt đầu thức trong lúc người dùng đọc trang chủ
export function warmUp(baseUrl) {
  if (!SLEEPY) return;
  track(() => fetch(`${baseUrl}/health`)).catch(() => {});
}

export function useServerWaking() {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => waking,
  );
}
