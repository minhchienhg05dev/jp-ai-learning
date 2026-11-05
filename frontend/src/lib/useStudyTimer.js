// Đếm phút học (FR-20, BR20): mỗi phút gửi 1 tín hiệu nếu tab đang mở và người dùng có thao tác trong 2 phút gần nhất.
import { useEffect } from "react";
import { api } from "./api";

export function useStudyTimer(enabled) {
  useEffect(() => {
    if (!enabled) return;
    let lastActive = Date.now();
    const mark = () => (lastActive = Date.now());
    const events = ["pointerdown", "keydown", "scroll", "pointermove"];
    events.forEach((e) => window.addEventListener(e, mark, { passive: true }));
    const id = setInterval(() => {
      if (document.visibilityState === "visible" && Date.now() - lastActive < 120_000) api.post("/progress/ping").catch(() => {});
    }, 60_000);
    return () => {
      clearInterval(id);
      events.forEach((e) => window.removeEventListener(e, mark));
    };
  }, [enabled]);
}
