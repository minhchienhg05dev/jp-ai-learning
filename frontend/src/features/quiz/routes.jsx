// Route của module quiz - Phụ trách: Chiến (UC12)
// access: "public" (ai cũng vào được) | "learner" (đã đăng nhập) | "admin" (vai trò quản trị)
import QuizPage from "./QuizPage";
import MistakeNotebookPage from "./MistakeNotebookPage";

const routes = [
  { path: "/hoc/bai/:lessonId/kiem-tra", element: <QuizPage />, access: "learner", title: "Bài kiểm tra cuối bài" },
  { path: "/so-tay-loi-sai", element: <MistakeNotebookPage />, access: "learner", title: "Sổ tay lỗi sai" },
];

export default routes;
