// Tải chi tiết bài học + hàm đánh dấu tiến độ. Dùng chung cho LessonPage, Flashcard, Grammar, Kanji.
import { useCallback } from "react";
import { api } from "../../lib/api";
import { refresh, useApi } from "../../lib/cache";

// Dữ liệu bài dùng chung giữa trang bài, Từ vựng, Kanji, Ngữ pháp: chuyển qua lại không phải tải lại.
export function useLesson(lessonId) {
  const { data: lesson, error, loading, setData } = useApi(`/learning/lessons/${lessonId}`);

  // part: "vocab" | "kanji" | "grammar"
  const markDone = useCallback(
    async (part) => {
      const col = `${part}_done`;
      setData((l) => (l ? { ...l, progress: { ...l.progress, [col]: true } } : l)); // hiện ngay, không chờ server
      try {
        const progress = await api.post(`/learning/lessons/${lessonId}/progress`, { part });
        setData((l) => (l ? { ...l, progress } : l));
        refresh("/learning/my-roadmap");
        return progress;
      } catch {
        setData((l) => (l ? { ...l, progress: { ...l.progress, [col]: false } } : l)); // lưu không được thì trả lại
        return null;
      }
    },
    [lessonId, setData],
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
