// Route của module ai - Phụ trách: Chiến (UC16, UC17, UC18, UC19, UC20, UC21, UCA)
// access: "public" (ai cũng vào được) | "learner" (đã đăng nhập) | "admin" (vai trò quản trị)
import PlacementPage from "./PlacementPage";
import KaiwaPage from "./KaiwaPage";
import PronunciationPage from "./PronunciationPage";

const routes = [
  { path: "/danh-gia-nang-luc", element: <PlacementPage />, access: "learner", title: "AI Placement Test" },
  { path: "/ai/kaiwa", element: <KaiwaPage />, access: "learner", title: "AI Kaiwa - Luyện hội thoại" },
  { path: "/ai/phat-am", element: <PronunciationPage />, access: "learner", title: "Luyện phát âm và Pitch Accent" },
];

export default routes;
