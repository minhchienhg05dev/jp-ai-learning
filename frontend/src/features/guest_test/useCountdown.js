// Đếm ngược theo giờ máy chủ: lấy độ lệch đồng hồ từ server_now để máy học viên chỉnh giờ cũng không ảnh hưởng.
import { useEffect, useState } from "react";

export function useCountdown(deadline, serverNow, onExpire) {
  const [left, setLeft] = useState(null);
  useEffect(() => {
    if (!deadline) return;
    const skew = serverNow ? new Date(serverNow) - Date.now() : 0;
    const end = new Date(deadline).getTime();
    let fired = false;
    const tick = () => {
      const ms = end - (Date.now() + skew);
      setLeft(Math.max(0, ms));
      if (ms <= 0 && !fired) {
        fired = true;
        onExpire?.();
      }
    };
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [deadline, serverNow]); // eslint-disable-line react-hooks/exhaustive-deps
  return left;
}

export const fmtClock = (ms) => {
  if (ms == null) return "--:--";
  const s = Math.ceil(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};
