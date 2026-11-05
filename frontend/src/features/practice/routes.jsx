// Route của khu luyện tập Kana, Kanji, từ vựng. Ai cũng vào được, tiến độ lưu theo tài khoản hoặc khách.
// Các trang nạp riêng (lazy) để trang chủ tải nhanh.
import { lazy } from "react";

const PracticeHubPage = lazy(() => import("./PracticeHubPage"));
const SetupRoute = lazy(() => import("./SetupPage"));
const GamePage = lazy(() => import("./GamePage"));
const StatsPage = lazy(() => import("./StatsPage"));
const CreditsPage = lazy(() => import("./CreditsPage"));

const routes = [
  { path: "/luyen-tap", element: <PracticeHubPage />, access: "public", title: "Luyện tập" },
  { path: "/luyen-tap/:dojo", element: <SetupRoute />, access: "public", title: "Chọn nhóm luyện tập" },
  { path: "/luyen-tap/:dojo/choi", element: <GamePage />, access: "public", title: "Luyện tập" },
  { path: "/tien-do", element: <StatsPage />, access: "public", title: "Tiến độ" },
  { path: "/nguon-du-lieu", element: <CreditsPage />, access: "public", title: "Nguồn dữ liệu" },
];

export default routes;
