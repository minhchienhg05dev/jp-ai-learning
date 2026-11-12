// Cài Ekigo như ứng dụng (PWA) và bật thông báo nhắc học (Web Push).
// - registerSW(): đăng ký service worker (public/sw.js). Khi dev chỉ dùng cho thông báo, không lưu đệm.
// - useInstall(): có cài được không, đã cài chưa, iPhone thì hướng dẫn "Thêm vào Màn hình chính".
// - push*: bật / tắt / trạng thái nhận thông báo trên máy này.
import { useSyncExternalStore } from "react";
import { api } from "./api";

let deferred = null; // sự kiện beforeinstallprompt (Chrome, Edge, Android)
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn());

export function registerSW() {
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    emit();
  });
  const url = import.meta.env.DEV ? "/sw.js?mode=dev" : "/sw.js";
  window.addEventListener("load", () => navigator.serviceWorker.register(url).catch(() => {}));
}

const isStandalone = () => window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

function snapshot() {
  return `${!!deferred}|${isStandalone()}`;
}

export function useInstall() {
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    snapshot,
  );
  return {
    installed: isStandalone(),
    canPrompt: !!deferred,
    ios: isIOS() && !isStandalone(),
    async install() {
      if (!deferred) return false;
      deferred.prompt();
      const choice = await deferred.userChoice.catch(() => null);
      deferred = null;
      emit();
      return choice?.outcome === "accepted";
    },
  };
}

// ------------------------------------------------------------ thông báo nhắc học
export const pushSupported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

function keyToBytes(b64) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function registration() {
  const reg = (await navigator.serviceWorker.getRegistration()) || (await navigator.serviceWorker.register(import.meta.env.DEV ? "/sw.js?mode=dev" : "/sw.js"));
  await navigator.serviceWorker.ready;
  return reg;
}

/** Trạng thái trên máy này: unsupported | server-off | denied | off | on */
export async function pushState() {
  if (!pushSupported()) return "unsupported";
  const cfg = await api.get("/notify/config").catch(() => null);
  if (!cfg?.enabled) return "server-off";
  if (Notification.permission === "denied") return "denied";
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  return sub ? "on" : "off";
}

export async function enablePush() {
  if (!pushSupported()) throw new Error("Trình duyệt này không hỗ trợ thông báo. Trên iPhone, hãy cài Ekigo ra màn hình chính trước.");
  const cfg = await api.get("/notify/config");
  if (!cfg?.enabled) throw new Error("Máy chủ chưa bật thông báo nhắc học.");
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error("Bạn chưa cho phép thông báo. Mở cài đặt trang web của trình duyệt để cho phép.");
  const reg = await registration();
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    try {
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(cfg.public_key) });
    } catch {
      throw new Error("Trình duyệt không đăng ký được thông báo (chế độ ẩn danh hoặc dịch vụ thông báo bị chặn). Thử lại bằng cửa sổ thường.");
    }
  }
  const json = sub.toJSON();
  await api.post("/notify/subscribe", { endpoint: json.endpoint, keys: json.keys });
  return "on";
}

export async function disablePush() {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await api.post("/notify/unsubscribe", { endpoint: sub.endpoint }).catch(() => {});
    await sub.unsubscribe().catch(() => {});
  }
  return "off";
}
