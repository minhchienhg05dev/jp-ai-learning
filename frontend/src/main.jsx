import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// Font tự host. Chữ Nhật được chia nhỏ theo unicode-range, trình duyệt chỉ tải phần ký tự cần.
// Các font chữ Nhật tuỳ chọn khác chỉ nạp khi người dùng chọn (xem lib/prefs.js).
import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/500.css";
import "@fontsource/be-vietnam-pro/600.css";
import "@fontsource/be-vietnam-pro/700.css";
import "@fontsource/be-vietnam-pro/800.css";
import "@fontsource/zen-kaku-gothic-new/400.css";
import "@fontsource/zen-kaku-gothic-new/700.css";
import "./index.css";
import { applyPrefs } from "./lib/prefs";
import { registerSW } from "./lib/pwa";
import App from "./App.jsx";

applyPrefs();
registerSW();

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
