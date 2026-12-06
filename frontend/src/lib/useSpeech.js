// Nhận giọng nói tiếng Nhật bằng Web Speech API của trình duyệt (Chrome, Edge).
// Chỉ chữ nhận được mới gửi lên máy chủ, âm thanh không rời khỏi máy (BR18).
// continuous: nghe liên tục, gửi khi im lặng silenceMs hoặc bấm dừng (AI Kaiwa); mặc định nghe một câu như trước.
import { useCallback, useEffect, useRef, useState } from "react";
import { createListener } from "./speechListener";

const Recognition = typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

export const speechSupported = Boolean(Recognition);

const MESSAGES = {
  "not-allowed": "Bạn chưa cho phép dùng micro. Bấm vào biểu tượng ổ khoá trên thanh địa chỉ để bật.",
  "no-speech": "Máy chưa nghe thấy gì, hãy nói to và rõ hơn.",
  network: "Nhận giọng nói cần kết nối mạng.",
  "audio-capture": "Không tìm thấy micro.",
};

export function useSpeech({ onResult, alternatives = 5, continuous = false, silenceMs = 2000 } = {}) {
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
    const l = createListener(Recognition, {
      continuous,
      silenceMs,
      alternatives,
      onStart: () => {
        setError("");
        setInterim("");
        setListening(true);
      },
      onInterim: setInterim,
      onResult: (alts) => cb.current?.(alts),
      onError: (code) => {
        if (code !== "aborted") setError(MESSAGES[code] || "Không nhận được giọng nói, thử lại nhé.");
      },
      onEnd: () => setListening(false),
    });
    rec.current = l;
    try {
      l.start();
    } catch {
      setListening(false);
    }
  }, [alternatives, continuous, silenceMs]);

  const stop = useCallback(() => rec.current?.stop(), []);

  return { supported: speechSupported, listening, interim, error, start, stop, clearError: () => setError("") };
}
