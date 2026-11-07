// Trạng thái hướng dẫn sử dụng (tour): đang chạy tour nào, tour nào đã xem. Lưu "đã xem" ở trình duyệt.
import { useSyncExternalStore } from "react";

const KEY = "ekigo_tours_seen";
let active = null; // { id, chain }
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn());

function readSeen() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}");
  } catch {
    return {};
  }
}

export function isSeen(id) {
  const s = readSeen();
  return !!(s["*"] || s[id]);
}

export function markSeen(id) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...readSeen(), [id]: Date.now() }));
  } catch {
    /* trình duyệt chặn lưu: lần sau tour có thể hiện lại, không sao */
  }
}

/** Bật lại tự động hiện hướng dẫn ở mọi trang. */
export function resetTours() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* bỏ qua */
  }
}

export function startTour(id, opts = {}) {
  active = { id, auto: !!opts.auto, key: Date.now() };
  emit();
}

export function stopTour() {
  active = null;
  emit();
}

export function useActiveTour() {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => active,
  );
}
