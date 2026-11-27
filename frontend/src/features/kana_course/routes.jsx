// Route của chặng chữ cái (Hiragana, Katakana đầu lộ trình N5) - Phụ trách: Chiến
// access: "public" (ai cũng vào được) | "learner" (đã đăng nhập) | "admin" (vai trò quản trị)
// Hai đường dẫn cố định đứng trước :lessonId để không bị hiểu là mã bài.
import KanaLessonPage from "./KanaLessonPage";
import KanaReviewPage from "./KanaReviewPage";
import KanaSkipPage from "./KanaSkipPage";

const routes = [
  { path: "/hoc/chu-cai/on-tap", element: <KanaReviewPage />, access: "learner", title: "Chữ cần ôn" },
  { path: "/hoc/chu-cai/kiem-tra", element: <KanaSkipPage />, access: "learner", title: "Test bỏ qua chặng chữ cái" },
  { path: "/hoc/chu-cai/:lessonId", element: <KanaLessonPage />, access: "learner", title: "Bài chữ cái" },
];

export default routes;
