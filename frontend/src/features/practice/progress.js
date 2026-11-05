// Tiến độ luyện tập, lưu ở trình duyệt theo từng tài khoản (khách dùng chung một ngăn "guest").
// Mỗi mục lưu: c = số lần đúng, w = số lần sai, s = chuỗi đúng hiện tại, t = lần gặp gần nhất.
import { useSyncExternalStore } from "react";
import { ACHIEVEMENTS } from "./achievements";

const KEY = (uid) => `jp_practice_${uid || "guest"}`;
const EMPTY = () => ({
  items: {},
  sessions: [],
  days: {},
  achievements: {},
  totals: { answers: 0, correct: 0, listenCorrect: 0 },
  modes: {},
  bestCombo: 0,
});

const states = new Map();
const listeners = new Set();

function read(uid) {
  const k = KEY(uid);
  if (!states.has(k)) {
    let s = EMPTY();
    try {
      const raw = localStorage.getItem(k);
      if (raw) s = { ...EMPTY(), ...JSON.parse(raw) };
    } catch {
      /* dữ liệu hỏng hoặc bị chặn: bắt đầu lại */
    }
    states.set(k, s);
  }
  return states.get(k);
}

function write(uid, next) {
  const k = KEY(uid);
  states.set(k, next);
  try {
    localStorage.setItem(k, JSON.stringify(next));
  } catch {
    /* hết dung lượng hoặc bị chặn: giữ trong phiên */
  }
  listeners.forEach((l) => l());
}

export function dayKey(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function getProgress(uid) {
  return read(uid);
}

export function useProgress(uid) {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => read(uid),
  );
}

export function recordAnswer(uid, item, ok, mode) {
  const s = read(uid);
  const prev = s.items[item.key] || { c: 0, w: 0, s: 0, t: 0 };
  const today = dayKey();
  write(uid, {
    ...s,
    items: { ...s.items, [item.key]: { c: prev.c + (ok ? 1 : 0), w: prev.w + (ok ? 0 : 1), s: ok ? prev.s + 1 : 0, t: Date.now() } },
    days: { ...s.days, [today]: (s.days[today] || 0) + 1 },
    totals: {
      answers: s.totals.answers + 1,
      correct: s.totals.correct + (ok ? 1 : 0),
      listenCorrect: (s.totals.listenCorrect || 0) + (ok && mode === "listen" ? 1 : 0),
    },
  });
}

// Kết thúc một lượt: lưu lịch sử, trả về các thành tích vừa mở
export function recordSession(uid, summary) {
  const s = read(uid);
  const next = {
    ...s,
    sessions: [{ ...summary, at: Date.now() }, ...s.sessions].slice(0, 60),
    modes: { ...s.modes, [summary.mode]: (s.modes[summary.mode] || 0) + 1 },
    bestCombo: Math.max(s.bestCombo, summary.bestCombo),
  };
  const unlocked = ACHIEVEMENTS.filter((a) => !next.achievements[a.id] && a.test(next, summary));
  if (unlocked.length) {
    next.achievements = { ...next.achievements };
    unlocked.forEach((a) => (next.achievements[a.id] = Date.now()));
  }
  write(uid, next);
  return unlocked;
}

// Một mục coi là "đã thuộc" khi đúng ít nhất 2 lần và lần gần nhất đúng
export const isLearned = (st) => Boolean(st && st.c >= 2 && st.s >= 1);
export const isMastered = (st) => Boolean(st && st.s >= 4);

// Mức thuộc 0..1 để tô màu ô chữ
export function mastery(st) {
  if (!st) return 0;
  const acc = st.c / Math.max(1, st.c + st.w);
  return Math.min(1, (Math.min(st.s, 4) / 4) * 0.6 + acc * 0.4 * Math.min(1, (st.c + st.w) / 3));
}

export function countLearned(state, prefix) {
  return Object.entries(state.items).filter(([k, v]) => k.startsWith(prefix) && isLearned(v)).length;
}

// Số ngày học liên tiếp tính đến hôm nay (hoặc hôm qua nếu hôm nay chưa học)
export function dayStreak(state) {
  let n = 0;
  const d = new Date();
  if (!state.days[dayKey(d)]) d.setDate(d.getDate() - 1);
  while (state.days[dayKey(d)]) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export function resetProgress(uid) {
  write(uid, EMPTY());
}
