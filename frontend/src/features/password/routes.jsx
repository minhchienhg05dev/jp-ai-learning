// Route của module password - Phụ trách: Sơn (UC05)
// access: "public" (ai cũng vào được) | "learner" (đã đăng nhập) | "admin" (vai trò quản trị)
import ForgotPasswordPage from "./ForgotPasswordPage";
import ResetPasswordPage from "./ResetPasswordPage";

const routes = [
  { path: "/quen-mat-khau", element: <ForgotPasswordPage />, access: "public", title: "Quên mật khẩu" },
  { path: "/dat-lai-mat-khau", element: <ResetPasswordPage />, access: "public", title: "Đặt lại mật khẩu" },
];

export default routes;
