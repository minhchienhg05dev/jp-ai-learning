// Route của module progress - Phụ trách: Sơn (UC14)
// access: "public" (ai cũng vào được) | "learner" (đã đăng nhập) | "admin" (vai trò quản trị)
import ProgressPage from "./ProgressPage";

const routes = [
  { path: "/tien-do", element: <ProgressPage />, access: "learner", title: "Tiến độ học tập" },
];

export default routes;
