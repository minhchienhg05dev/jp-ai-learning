// Route của module admin_ai - Phụ trách: Long (UC29)
// access: "public" (ai cũng vào được) | "learner" (đã đăng nhập) | "admin" (vai trò quản trị)
import AiMonitorPage from "./AiMonitorPage";

const routes = [
  { path: "/admin/ai", element: <AiMonitorPage />, access: "admin", title: "Giám sát và cấu hình AI" },
];

export default routes;
