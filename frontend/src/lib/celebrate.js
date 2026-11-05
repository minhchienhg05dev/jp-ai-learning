// Pháo giấy khi đạt thành tích. Tự tắt nếu người dùng chọn giảm hiệu ứng.
import confetti from "canvas-confetti";
import { motionReduced } from "./prefs";

const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

export function celebrate(power = 1) {
  if (motionReduced()) return;
  const colors = ["--n5", "--n4", "--n3", "--n2", "--n1", "--brand"].map(css).filter(Boolean);
  const base = { colors, disableForReducedMotion: true, zIndex: 80 };
  confetti({ ...base, particleCount: Math.round(80 * power), spread: 70, origin: { y: 0.65 } });
  if (power > 1) {
    setTimeout(() => confetti({ ...base, particleCount: 60, angle: 60, spread: 60, origin: { x: 0, y: 0.7 } }), 180);
    setTimeout(() => confetti({ ...base, particleCount: 60, angle: 120, spread: 60, origin: { x: 1, y: 0.7 } }), 300);
  }
}
