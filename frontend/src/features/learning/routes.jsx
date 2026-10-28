// Route của module learning - Phụ trách: Chiến (UC07, UC08, UC09, UC10)
// access: "public" (ai cũng vào được) | "learner" (đã đăng nhập) | "admin" (vai trò quản trị)
import MyRoadmapPage from "./MyRoadmapPage";
import LessonPage from "./LessonPage";
import FlashcardPage from "./FlashcardPage";
import GrammarPage from "./GrammarPage";
import KanjiPage from "./KanjiPage";

const routes = [
  { path: "/hoc", element: <MyRoadmapPage />, access: "learner", title: "Lộ trình của tôi" },
  { path: "/hoc/bai/:lessonId", element: <LessonPage />, access: "learner", title: "Bài học" },
  { path: "/hoc/bai/:lessonId/tu-vung", element: <FlashcardPage />, access: "learner", title: "Từ vựng - Flashcard" },
  { path: "/hoc/bai/:lessonId/ngu-phap", element: <GrammarPage />, access: "learner", title: "Ngữ pháp" },
  { path: "/hoc/bai/:lessonId/kanji", element: <KanjiPage />, access: "learner", title: "Kanji" },
];

export default routes;
