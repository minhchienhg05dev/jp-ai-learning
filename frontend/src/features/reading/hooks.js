// Hook dùng chung cho khu Học tập: danh sách truyện đọc và sổ từ cá nhân.
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../auth/AuthContext";
import { api } from "../../lib/api";
import { setCached, useApi } from "../../lib/cache";
import { toast } from "../../lib/toast";
import { loadReaders } from "./dict";

export function useReaders() {
  const [state, setState] = useState({ stories: null, error: null });
  useEffect(() => {
    loadReaders()
      .then((d) => setState({ stories: d.stories, error: null }))
      .catch(() => setState({ stories: null, error: "Không tải được truyện đọc" }));
  }, []);
  return state;
}

export function useNotebook() {
  const { isLoggedIn } = useAuth();
  const { data } = useApi(isLoggedIn ? "/learning/notebook" : null);
  const saved = useMemo(() => new Set((data?.items || []).map((x) => x.w)), [data]);
  const save = async (word) => {
    try {
      const row = await api.put(`/learning/notebook/${encodeURIComponent(word.w)}`, { r: word.r || "", vi: word.vi || "", level: word.level || null, source: word.source || null });
      setCached("/learning/notebook", (cur) => ({ items: [row, ...(cur?.items || []).filter((x) => x.w !== row.w)] }));
      toast(row.in_review ? `Đã lưu ${word.w} vào sổ từ, sẽ có trong ôn tập từ ngày mai` : `Đã lưu ${word.w} vào sổ từ`);
    } catch (e) {
      toast.error(e.message);
    }
  };
  const remove = async (w) => {
    await api.delete(`/learning/notebook/${encodeURIComponent(w)}`).catch(() => {});
    setCached("/learning/notebook", (cur) => ({ items: (cur?.items || []).filter((x) => x.w !== w) }));
  };
  return { items: data?.items || [], saved, save, remove, isLoggedIn };
}
