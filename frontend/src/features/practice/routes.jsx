// Route của khu luyện tập Kana, Kanji, từ vựng. Ai cũng vào được, tiến độ lưu theo tài khoản hoặc khách.
// Các trang nạp riêng để trang chủ tải nhanh, rồi được tải sẵn lúc trình duyệt rảnh (preloadPractice)
// để lần đầu bấm vào cũng hiện ngay.
import { lazyPreload } from "../../lib/lazyPreload";

const PracticeHubPage = lazyPreload(() => import("./PracticeHubPage"));
const SetupRoute = lazyPreload(() => import("./SetupPage"));
const GamePage = lazyPreload(() => import("./GamePage"));
const StatsPage = lazyPreload(() => import("./StatsPage"));
const CreditsPage = lazyPreload(() => import("./CreditsPage"));

export function preloadPractice() {
  [PracticeHubPage, SetupRoute, GamePage, StatsPage, CreditsPage].forEach((page) => page.preload());
}

const routes = [
  { path: "/luyen-tap", element: <PracticeHubPage />, access: "public", title: "Luyện tập" },
  { path: "/luyen-tap/:dojo", element: <SetupRoute />, access: "public", title: "Chọn nhóm luyện tập" },
  { path: "/luyen-tap/:dojo/choi", element: <GamePage />, access: "public", title: "Luyện tập" },
  { path: "/tien-do", element: <StatsPage />, access: "public", title: "Tiến độ" },
  { path: "/nguon-du-lieu", element: <CreditsPage />, access: "public", title: "Nguồn dữ liệu" },
];

export default routes;
