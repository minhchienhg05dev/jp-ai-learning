// Bộ nhớ tạm cho các request GET: trang đã mở rồi thì lần sau hiện ngay dữ liệu cũ,
// đồng thời tải lại ngầm để cập nhật (stale-while-revalidate). Nhờ vậy chuyển trang không phải chờ backend.
//
// Dùng:
//   const { data, error, loading, setData } = useApi("/learning/my-roadmap");
//   prefetch(`/learning/lessons/${id}`);          // tải trước khi người dùng sắp bấm vào
//   invalidate("/learning/");                       // dữ liệu đã đổi ở server: lần sau phải tải lại
//   refresh("/quiz/mistakes");                      // như invalidate, và tải lại ngầm ngay
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { api } from "./api";

const FRESH_MS = 15_000; // trong khoảng này coi như còn mới, không tải lại

const store = new Map(); // path -> { data, at, promise }
const listeners = new Set();
let version = 0;

function emit() {
  version++;
  listeners.forEach((fn) => fn());
}

export function peek(path) {
  return store.get(path)?.data;
}

// Tải (hoặc dùng lại request đang chạy) và lưu vào bộ nhớ tạm
export function load(path) {
  const entry = store.get(path) || {};
  if (entry.promise) return entry.promise;
  const promise = api
    .get(path)
    .then((data) => {
      store.set(path, { data, at: Date.now() });
      emit();
      return data;
    })
    .catch((e) => {
      const cur = store.get(path);
      if (cur) store.set(path, { data: cur.data, at: cur.at });
      throw e;
    });
  store.set(path, { ...entry, promise });
  return promise;
}

// Trả về promise (không bao giờ lỗi) để có thể tải trước lần lượt từng mục
export function prefetch(path) {
  const entry = store.get(path);
  if (entry?.promise) return entry.promise.catch(() => {});
  if (entry && Date.now() - entry.at < FRESH_MS) return Promise.resolve();
  return load(path).catch(() => {});
}

export function setCached(path, updater) {
  const cur = store.get(path);
  const data = typeof updater === "function" ? updater(cur?.data) : updater;
  store.set(path, { data, at: cur?.at ?? Date.now() });
  emit();
}

// Đánh dấu cũ mọi mục bắt đầu bằng prefix: vẫn hiện dữ liệu cũ ngay, nhưng sẽ tải lại khi mở trang
export function invalidate(prefix = "") {
  for (const [key, entry] of store) if (key.startsWith(prefix)) store.set(key, { data: entry.data, at: 0 });
}

// Xoá sạch (đăng nhập, đăng xuất: dữ liệu của người trước không được hiện cho người sau)
export function clearCache() {
  store.clear();
  emit();
}

function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useApi(path) {
  useSyncExternalStore(subscribe, () => version);
  const [error, setError] = useState("");
  const data = path ? peek(path) : undefined;

  useEffect(() => {
    if (!path) return;
    setError("");
    const entry = store.get(path);
    if (entry && !entry.promise && Date.now() - entry.at < FRESH_MS) return;
    let alive = true;
    load(path).catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [path]);

  const setData = useCallback((updater) => path && setCached(path, updater), [path]);
  return { data, error: data === undefined ? error : "", loading: data === undefined && !error, setData };
}

// Dữ liệu vừa đổi ở server: đánh dấu cũ và tải lại ngầm ngay, để lúc người dùng mở trang đã có bản mới
export function refresh(prefix) {
  invalidate(prefix);
  for (const key of store.keys()) if (key.startsWith(prefix)) load(key).catch(() => {});
}
