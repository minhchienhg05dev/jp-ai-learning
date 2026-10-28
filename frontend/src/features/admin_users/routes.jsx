// Route của module admin_users - Phụ trách: Sơn (UC28, UC31)
// access: "public" (ai cũng vào được) | "learner" (đã đăng nhập) | "admin" (vai trò quản trị)
import UserManagementPage from "./UserManagementPage";
import StatsPage from "./StatsPage";

const routes = [
  { path: "/admin/nguoi-dung", element: <UserManagementPage />, access: "admin", title: "Quản lý người dùng" },
  { path: "/admin/thong-ke", element: <StatsPage />, access: "admin", title: "Báo cáo thống kê" },
];

export default routes;
