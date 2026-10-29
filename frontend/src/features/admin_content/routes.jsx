// Route của module admin_content - Phụ trách: Long (UC23, UC24, UC25, UC26, UC27)
// access: "public" (ai cũng vào được) | "learner" (đã đăng nhập) | "admin" (vai trò quản trị)
import AdminHomePage from "./AdminHomePage";
import LessonEditorPage from "./LessonEditorPage";
import LessonListPage from "./LessonListPage";
import QuestionBankPage from "./QuestionBankPage";
import ReviewQueuePage from "./ReviewQueuePage";
import RoadmapBuilderPage from "./RoadmapBuilderPage";

const routes = [
  { path: "/admin", element: <AdminHomePage />, access: "admin", title: "Trang quản trị" },
  { path: "/admin/bai-hoc", element: <LessonListPage />, access: "admin", title: "Bài học" },
  { path: "/admin/bai-hoc/:lessonId", element: <LessonEditorPage />, access: "admin", title: "Biên soạn bài học" },
  { path: "/admin/cau-hoi", element: <QuestionBankPage />, access: "admin", title: "Ngân hàng câu hỏi" },
  { path: "/admin/kiem-duyet", element: <ReviewQueuePage />, access: "admin", title: "Kiểm duyệt và xuất bản" },
  { path: "/admin/lo-trinh", element: <RoadmapBuilderPage />, access: "admin", title: "Thiết kế lộ trình" },
];

export default routes;
