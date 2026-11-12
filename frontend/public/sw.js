// Service worker của Ekigo: cài web như ứng dụng, mở được khi mạng chập chờn, nhận thông báo nhắc học.
// - Trang (điều hướng): lấy mạng trước, mất mạng thì dùng bản đã lưu.
// - /assets/* (tên file có mã băm, không đổi nội dung): lấy bản đã lưu trước.
// - /data/* (từ điển, truyện đọc, nét Kanji): dùng bản đã lưu ngay, đồng thời tải bản mới cho lần sau.
// - API ở máy chủ khác: không đụng tới.
// Khi chạy dev (sw.js?mode=dev) chỉ nhận thông báo, không lưu gì để không làm hỏng tải lại nóng của Vite.
const VERSION = "ekigo-v1";
const SHELL = `${VERSION}-shell`;
const DATA = `${VERSION}-data`;
const DEV = new URL(self.location.href).searchParams.get("mode") === "dev";
const PRECACHE = ["/", "/manifest.webmanifest", "/favicon.svg", "/icon-192.png", "/icon-512.png"];

self.addEventListener("install", (event) => {
  if (!DEV) event.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => DEV || !k.startsWith(VERSION)).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

async function networkFirst(request) {
  const cache = await caches.open(SHELL);
  try {
    const res = await fetch(request);
    if (res.ok) cache.put("/", res.clone());
    return res;
  } catch {
    return (await cache.match("/")) || Response.error();
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(SHELL);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) cache.put(request, res.clone());
  return res;
}

async function staleWhileRevalidate(request, event) {
  const cache = await caches.open(DATA);
  const hit = await cache.match(request);
  const update = fetch(request)
    .then((res) => {
      if (res.ok) cache.put(request, res.clone());
      return res;
    })
    .catch(() => hit);
  if (hit) {
    event.waitUntil(update);
    return hit;
  }
  return update;
}

self.addEventListener("fetch", (event) => {
  if (DEV) return;
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === "navigate") return event.respondWith(networkFirst(request));
  if (url.pathname.startsWith("/assets/")) return event.respondWith(cacheFirst(request));
  if (url.pathname.startsWith("/data/") || url.pathname.startsWith("/fonts/")) return event.respondWith(staleWhileRevalidate(request, event));
});

// ------------------------------------------------------------ thông báo nhắc học
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data && event.data.text() };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "Ekigo 駅語", {
      body: data.body || "Đến giờ học tiếng Nhật rồi.",
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      tag: data.tag || "ekigo",
      renotify: true,
      lang: "vi",
      data: { url: data.url || "/on-tap" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const same = wins.find((w) => new URL(w.url).origin === self.location.origin);
      if (same) {
        await same.focus();
        return same.navigate(target).catch(() => same);
      }
      return self.clients.openWindow(target);
    })(),
  );
});
