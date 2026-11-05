// Route của module admin_content - Phụ trách: Long (UC23, UC24, UC25, UC26, UC27)
// access: "public" (ai cũng vào được) | "learner" (đã đăng nhập) | "admin" (vai trò quản trị)
// Trang quản trị nạp riêng (lazy) vì học viên không cần tải.
import { lazy } from "react";

const AdminHomePage = lazy(() => import("./AdminHomePage"));
const LessonEditorPage = lazy(() => import("./LessonEditorPage"));
const LessonListPage = lazy(() => import("./LessonListPage"));
const QuestionBankPage = lazy(() => import("./QuestionBankPage"));
const ReviewQueuePage = lazy(() => import("./ReviewQueuePage"));
const RoadmapBuilderPage = lazy(() => import("./RoadmapBuilderPage"));

const routes = [
  { path: "/admin", element: <AdminHomePage />, access: "admin", title: "Trang quản trị" },
  { path: "/admin/bai-hoc", element: <LessonListPage />, access: "admin", title: "Bài học" },
  { path: "/admin/bai-hoc/:lessonId", element: <LessonEditorPage />, access: "admin", title: "Biên soạn bài học" },
  { path: "/admin/cau-hoi", element: <QuestionBankPage />, access: "admin", title: "Ngân hàng câu hỏi" },
  { path: "/admin/kiem-duyet", element: <ReviewQueuePage />, access: "admin", title: "Kiểm duyệt và xuất bản" },
  { path: "/admin/lo-trinh", element: <RoadmapBuilderPage />, access: "admin", title: "Thiết kế lộ trình" },
];

export default routes;
