// Bài chữ cái: tải thông tin bài + bước đang học, lưu bước, ghi kết quả từng chữ, nộp bài kiểm tra cuối bài.
// Kết quả từng chữ chỉ vào danh sách "Chữ cần ôn" của chặng chữ cái (kana_progress),
// không vào sổ tay lỗi sai hay lịch ôn tập của bài thường.
import { useCallback } from "react";
import { api } from "../../lib/api";
import { invalidate, refresh, useApi } from "../../lib/cache";

// Khớp với KANA_RE ở backend (app/modules/kana/service.py)
const KANA_RE = /^[ぁ-ゖァ-ヺー]{1,3}$/;

/**
 * Gửi kết quả từng chữ. Một chữ gặp nhiều lần trong một lượt thì chỉ gửi một kết quả: sai ở bất kỳ lần nào là sai,
 * để chữ đó ở lại danh sách "Chữ cần ôn". review = true: đang luyện ở trang Chữ cần ôn, trả lời đúng thì chữ
 * được gỡ khỏi danh sách và hẹn ôn lại sau.
 */
export function postKanaAnswers(results, { review = false } = {}) {
  const byKana = new Map();
  for (const r of results) {
    if (!r.kana || !KANA_RE.test(r.kana)) continue;
    byKana.set(r.kana, (byKana.get(r.kana) ?? true) && r.correct);
  }
  const items = [...byKana].map(([kana, correct]) => ({ kana, correct }));
  const sends = [];
  for (let i = 0; i < items.length; i += 100) {
    sends.push(api.post("/kana/answers", { items: items.slice(i, i + 100), review }));
  }
  return Promise.all(sends)
    .catch(() => {})
    .finally(() => {
      if (items.length) invalidate("/kana/review");
    });
}

export function useKanaLesson(lessonId) {
  const path = `/kana/lessons/${lessonId}`;
  const { data, error, loading, setData } = useApi(path);

  // Lưu bước đang học. Không chặn người học nếu lưu lỗi (mất mạng chỉ làm mất chỗ học tiếp).
  const saveState = useCallback(
    (state) => {
      setData((d) => (d ? { ...d, state } : d));
      api.put(`${path}/state`, { state }).catch(() => {});
    },
    [path, setData],
  );

  const sendAnswers = useCallback((results) => postKanaAnswers(results), []);

  // Nộp tỉ lệ đúng của bài kiểm tra cuối bài. Đạt thì backend mở bài sau và xoá bước đang học.
  const complete = useCallback(
    async (ratio) => {
      const res = await api.post(`${path}/complete`, { ratio: Math.round(ratio * 1000) / 1000 });
      setData((d) => (d ? { ...d, progress: res.progress, state: res.passed ? null : d.state } : d));
      refresh("/learning/my-roadmap");
      invalidate("/kana/lessons/");
      return res;
    },
    [path, setData],
  );

  return { data, error, loading, saveState, sendAnswers, complete };
}
