// Route của module admin_content - Phụ trách: Long (UC23, UC24, UC25, UC26, UC27)
// access: "public" (ai cũng vào được) | "learner" (đã đăng nhập) | "admin" (vai trò quản trị)
// Trang quản trị nạp riêng vì học viên không cần tải; tài khoản quản trị thì được tải sẵn (preloadAdmin).
import { lazyPreload } from "../../lib/lazyPreload";

const AdminHomePage = lazyPreload(() => import("./AdminHomePage"));
const LessonEditorPage = lazyPreload(() => import("./LessonEditorPage"));
const LessonListPage = lazyPreload(() => import("./LessonListPage"));
const QuestionBankPage = lazyPreload(() => import("./QuestionBankPage"));
const ReviewQueuePage = lazyPreload(() => import("./ReviewQueuePage"));
const RoadmapBuilderPage = lazyPreload(() => import("./RoadmapBuilderPage"));
const AssistantPage = lazyPreload(() => import("./AssistantPage"));
const ImportExcelPage = lazyPreload(() => import("./ImportExcelPage"));

export function preloadAdmin() {
  [AdminHomePage, LessonEditorPage, LessonListPage, QuestionBankPage, ReviewQueuePage, RoadmapBuilderPage, AssistantPage, ImportExcelPage].forEach((page) =>
    page.preload(),
  );
}

const routes = [
  { path: "/admin", element: <AdminHomePage />, access: "admin", title: "Trang quản trị" },
  { path: "/admin/bai-hoc", element: <LessonListPage />, access: "admin", title: "Bài học" },
  { path: "/admin/bai-hoc/:lessonId", element: <LessonEditorPage />, access: "admin", title: "Biên soạn bài học" },
  { path: "/admin/cau-hoi", element: <QuestionBankPage />, access: "admin", title: "Ngân hàng câu hỏi" },
  { path: "/admin/kiem-duyet", element: <ReviewQueuePage />, access: "admin", title: "Kiểm duyệt và xuất bản" },
  { path: "/admin/lo-trinh", element: <RoadmapBuilderPage />, access: "admin", title: "Thiết kế lộ trình" },
  { path: "/admin/tro-ly", element: <AssistantPage />, access: "admin", title: "Trợ lý soạn bài" },
  { path: "/admin/nhap-excel", element: <ImportExcelPage />, access: "admin", title: "Nhập bài từ Excel" },
];

export default routes;
