// Route của module auth - Phụ trách: Long (UC03, UC04)
// access: "public" (ai cũng vào được) | "learner" (đã đăng nhập) | "admin" (vai trò quản trị)
import LoginPage from "./LoginPage";
import RegisterPage from "./RegisterPage";

const routes = [
  { path: "/dang-nhap", element: <LoginPage />, access: "public", title: "Đăng nhập" },
  { path: "/dang-ky", element: <RegisterPage />, access: "public", title: "Đăng ký tài khoản" },
];

export default routes;
