// Âm thanh tổng hợp bằng Web Audio (không cần file âm thanh). Tắt được trong phần Giao diện.
import { getPrefs } from "./prefs";

let ctx;
function audio() {
  if (!getPrefs().sound) return null;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq, start, dur, { type = "sine", gain = 0.12 } = {}) {
  const a = audio();
  if (!a) return;
  const t0 = a.currentTime + start;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sound = {
  // Đúng: hai nốt ngắn đi lên như chuông cửa tàu
  correct() {
    tone(1046.5, 0, 0.18);
    tone(1568, 0.08, 0.26);
  },
  // Sai: một nốt trầm
  wrong() {
    tone(196, 0, 0.22, { type: "triangle", gain: 0.16 });
  },
  // Chuỗi đúng liên tiếp
  combo() {
    [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.06, 0.2, { gain: 0.08 }));
  },
  // Về ga: giai điệu bốn nốt như nhạc báo tàu đến
  arrive() {
    [659.3, 523.3, 587.3, 392].forEach((f, i) => tone(f, i * 0.32, 0.6, { gain: 0.1 }));
  },
  tap() {
    tone(660, 0, 0.06, { gain: 0.05 });
  },
};

// Đọc tiếng Nhật bằng giọng có sẵn của trình duyệt
export function speakJa(text, rate = 0.85, onEnd) {
  if (!("speechSynthesis" in window)) return false;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "ja-JP";
  u.rate = rate;
  if (onEnd) u.onend = onEnd;
  const v = window.speechSynthesis.getVoices().find((x) => x.lang?.startsWith("ja"));
  if (v) u.voice = v;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
  return true;
}

export function hasJaVoice() {
  if (!("speechSynthesis" in window)) return false;
  return window.speechSynthesis.getVoices().some((x) => x.lang?.startsWith("ja"));
}
