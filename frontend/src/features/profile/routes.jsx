// Route của module profile - Phụ trách: Sơn (UC06)
// access: "public" (ai cũng vào được) | "learner" (đã đăng nhập) | "admin" (vai trò quản trị)
import ProfilePage from "./ProfilePage";

const routes = [
  { path: "/ho-so", element: <ProfilePage />, access: "learner", title: "Hồ sơ và mục tiêu học" },
];

export default routes;
