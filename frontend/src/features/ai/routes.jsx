// Route của module ai - Phụ trách: Chiến (UC16, UC17, UC18, UC19, UC20, UC21, UCA)
// access: "public" (ai cũng vào được) | "learner" (đã đăng nhập) | "admin" (vai trò quản trị)
import PlacementPage from "./PlacementPage";
import KaiwaPage from "./KaiwaPage";
import PronunciationPage from "./PronunciationPage";
import GrammarLabPage from "./GrammarLabPage";
import KanjiStudioPage from "../kanji/KanjiStudioPage";

const routes = [
  { path: "/danh-gia-nang-luc", element: <PlacementPage />, access: "learner", title: "Test đầu vào" },
  { path: "/ai/kaiwa", element: <KaiwaPage />, access: "learner", title: "AI Kaiwa - Luyện hội thoại" },
  { path: "/ai/phat-am", element: <PronunciationPage />, access: "learner", title: "Luyện phát âm và Pitch Accent" },
  { path: "/ai/kanji", element: <KanjiStudioPage />, access: "learner", title: "Kanji: viết tay và gợi nhớ" },
  { path: "/ai/ngu-phap", element: <GrammarLabPage />, access: "learner", title: "Ngữ pháp với AI" },
];

export default routes;
