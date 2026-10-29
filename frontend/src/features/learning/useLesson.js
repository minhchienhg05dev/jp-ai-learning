// Tải chi tiết bài học + hàm đánh dấu tiến độ. Dùng chung cho LessonPage, Flashcard, Grammar, Kanji.
import { useCallback, useEffect, useState } from "react";
import { api } from "../../lib/api";

export function useLesson(lessonId) {
  const [lesson, setLesson] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api
      .get(`/learning/lessons/${lessonId}`)
      .then((data) => alive && setLesson(data))
      .catch((e) => alive && setError(e.message))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [lessonId]);

  // part: "vocab" | "kanji" | "grammar"
  const markDone = useCallback(
    async (part) => {
      const progress = await api.post(`/learning/lessons/${lessonId}/progress`, { part });
      setLesson((l) => (l ? { ...l, progress } : l));
      return progress;
    },
    [lessonId],
  );

  return { lesson, error, loading, markDone };
}

// Đọc tiếng Nhật bằng giọng có sẵn của trình duyệt (chưa có file audio thì dùng cách này).
export function speakJa(text) {
  try {
    if (!("speechSynthesis" in window) || !text) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "ja-JP";
    u.rate = 0.9;
    window.speechSynthesis.speak(u);
  } catch {
    /* trình duyệt không hỗ trợ: bỏ qua */
  }
}
