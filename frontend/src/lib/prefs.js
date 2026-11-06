// Tuỳ chọn giao diện của người dùng: theme, font chữ Nhật, âm thanh, hiệu ứng. Lưu ở trình duyệt.
import { useSyncExternalStore } from "react";

const KEY = "jp_prefs";
const DEFAULTS = { theme: "tu-dong", jpFont: "kaku", sound: true, motion: "auto" };

export const THEMES = [
  { id: "tu-dong", name: "Tự động", note: "Theo chế độ sáng / tối của máy", dark: null, swatch: ["#f4f5f7", "#2b4ea2", "#0b0d12", "#ffb547"] },
  { id: "ban-ngay", name: "Sân ga ban ngày", dark: false, swatch: ["#f4f5f7", "#2b4ea2", "#00894b", "#c65f00"] },
  { id: "ga-dem", name: "Ga đêm", dark: true, swatch: ["#0b0d12", "#ffb547", "#1fbf72", "#36a4ea"] },
  { id: "shinkansen", name: "Shinkansen", dark: false, swatch: ["#f3f5f8", "#0b57c8", "#ffffff", "#cf1430"] },
  { id: "sakura", name: "Sakura", dark: false, swatch: ["#fbf1f4", "#b8325e", "#fae2ea", "#0f8a52"] },
  { id: "matcha", name: "Matcha", dark: false, swatch: ["#edf2e8", "#3d7337", "#e1ecd9", "#b8650f"] },
  { id: "fuji", name: "Núi Phú Sĩ", dark: true, swatch: ["#10161d", "#8fd0ff", "#e5ecf2", "#36c27f"] },
  { id: "ginza", name: "Ginza", dark: true, swatch: ["#15110d", "#ff9f43", "#f4ece3", "#4aa9e8"] },
  { id: "shibuya", name: "Đêm Shibuya", dark: true, swatch: ["#0d0b16", "#ff5fae", "#b99bff", "#4fb6ff"] },
];

export const JP_FONTS = [
  { id: "kaku", name: "Zen Kaku Gothic", note: "Gọn, dễ đọc trên màn hình" },
  { id: "klee", name: "Klee One", note: "Nét như chữ viết tay trong sách, hợp để học Kana" },
  { id: "maru", name: "Zen Maru Gothic", note: "Nét tròn, mềm" },
  { id: "mincho", name: "Shippori Mincho", note: "Kiểu chữ in sách báo" },
];

// Font tuỳ chọn nạp khi cần để trang đầu tải nhẹ
const FONT_LOADERS = {
  klee: () => Promise.all([import("@fontsource/klee-one/400.css"), import("@fontsource/klee-one/600.css")]),
  maru: () => Promise.all([import("@fontsource/zen-maru-gothic/500.css"), import("@fontsource/zen-maru-gothic/700.css")]),
  mincho: () => Promise.all([import("@fontsource/shippori-mincho/500.css"), import("@fontsource/shippori-mincho/700.css")]),
};
const loaded = new Set();
export function loadJpFont(id) {
  if (!FONT_LOADERS[id] || loaded.has(id)) return;
  loaded.add(id);
  FONT_LOADERS[id]().catch(() => loaded.delete(id));
}

function load() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
  } catch {
    return { ...DEFAULTS };
  }
}

let state = load();
const listeners = new Set();

export function applyPrefs(p = state, animate = false) {
  const el = document.documentElement;
  if (animate) {
    el.classList.add("theme-anim");
    setTimeout(() => el.classList.remove("theme-anim"), 450);
  }
  el.dataset.theme = p.theme;
  el.dataset.jpfont = p.jpFont;
  loadJpFont(p.jpFont);
  if (p.motion === "reduce") el.dataset.motion = "reduce";
  else delete el.dataset.motion;
  const meta = document.querySelector('meta[name="theme-color"]');
  const t = THEMES.find((x) => x.id === p.theme);
  if (meta && t) {
    const dark = t.dark ?? window.matchMedia?.("(prefers-color-scheme: dark)").matches;
    meta.setAttribute("content", t.dark === null ? (dark ? "#0b0d12" : "#f4f5f7") : t.swatch[0]);
  }
}

export function getPrefs() {
  return state;
}

export function setPrefs(patch) {
  state = { ...state, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* trình duyệt chặn lưu: vẫn áp dụng trong phiên này */
  }
  applyPrefs(state, "theme" in patch);
  listeners.forEach((l) => l());
}

function subscribe(l) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function usePrefs() {
  return useSyncExternalStore(subscribe, getPrefs);
}

// Người dùng tắt hiệu ứng trong máy hoặc trong tuỳ chọn
export function motionReduced() {
  if (state.motion === "reduce") return true;
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}
