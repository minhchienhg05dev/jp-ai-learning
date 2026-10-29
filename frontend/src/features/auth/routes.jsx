// Route của module auth - Phụ trách: Chiến (UC03, UC04)
// access: "public" (ai cũng vào được) | "learner" (đã đăng nhập) | "admin" (vai trò quản trị)
import LoginPage from "./LoginPage";
import RegisterPage from "./RegisterPage";
import GoogleCallbackPage from "./GoogleCallbackPage";

const routes = [
  { path: "/dang-nhap", element: <LoginPage />, access: "public", title: "Đăng nhập" },
  { path: "/dang-ky", element: <RegisterPage />, access: "public", title: "Đăng ký tài khoản" },
  { path: "/dang-nhap/google", element: <GoogleCallbackPage />, access: "public", title: "Đăng nhập Google" },
];

export default routes;
