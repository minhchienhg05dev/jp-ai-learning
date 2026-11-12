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
  onSeen?.(id);
}

/** Gộp danh sách đã xem lấy từ tài khoản (đăng nhập trên máy khác đã xem rồi thì không hiện lại). */
export function mergeSeen(ids) {
  if (!ids?.length) return;
  const cur = readSeen();
  const next = { ...cur };
  for (const id of ids) next[id] = next[id] || 1;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* bỏ qua */
  }
}

/** Danh sách id đã xem trên trình duyệt này. */
export function seenIds() {
  return Object.keys(readSeen()).filter((k) => k !== "*");
}

// TourHost gắn các hàm này khi đã đăng nhập để lưu "đã xem" / "xem lại từ đầu" lên tài khoản
let onSeen = null;
let onReset = null;
export function setSeenSync(sync) {
  onSeen = sync?.seen || null;
  onReset = sync?.reset || null;
}

/** Bật lại tự động hiện hướng dẫn ở mọi trang. */
export function resetTours() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* bỏ qua */
  }
  onReset?.();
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
