// Nhận giọng nói tiếng Nhật bằng Web Speech API của trình duyệt (Chrome, Edge).
// Chỉ chữ nhận được mới gửi lên máy chủ, âm thanh không rời khỏi máy (BR18).
import { useCallback, useEffect, useRef, useState } from "react";

const Recognition = typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

export const speechSupported = Boolean(Recognition);

export function useSpeech({ onResult, alternatives = 5 } = {}) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState("");
  const rec = useRef(null);
  const cb = useRef(onResult);
  useEffect(() => {
    cb.current = onResult;
  }, [onResult]);

  useEffect(() => () => rec.current?.abort(), []);

  const start = useCallback(() => {
    if (!Recognition) return setError("Trình duyệt này chưa hỗ trợ nhận giọng nói. Hãy dùng Chrome hoặc Edge.");
    rec.current?.abort();
    const r = new Recognition();
    r.lang = "ja-JP";
    r.interimResults = true;
    r.maxAlternatives = alternatives;
    r.continuous = false;
    r.onstart = () => {
      setError("");
      setInterim("");
      setListening(true);
    };
    r.onresult = (e) => {
      const res = e.results[e.results.length - 1];
      if (!res.isFinal) return setInterim(res[0].transcript);
      setInterim("");
      cb.current?.(Array.from(res, (a) => a.transcript));
    };
    r.onerror = (e) => {
      const msg = {
        "not-allowed": "Bạn chưa cho phép dùng micro. Bấm vào biểu tượng ổ khoá trên thanh địa chỉ để bật.",
        "no-speech": "Máy chưa nghe thấy gì, hãy nói to và rõ hơn.",
        network: "Nhận giọng nói cần kết nối mạng.",
        "audio-capture": "Không tìm thấy micro.",
      }[e.error];
      if (e.error !== "aborted") setError(msg || "Không nhận được giọng nói, thử lại nhé.");
    };
    r.onend = () => setListening(false);
    rec.current = r;
    try {
      r.start();
    } catch {
      setListening(false);
    }
  }, [alternatives]);

  const stop = useCallback(() => rec.current?.stop(), []);

  return { supported: speechSupported, listening, interim, error, start, stop, clearError: () => setError("") };
}
