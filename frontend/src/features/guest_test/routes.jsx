// Route của module guest_test - Phụ trách: Sơn (UC02)
// access: "public" (ai cũng vào được) | "learner" (đã đăng nhập) | "admin" (vai trò quản trị)
import GuestTestPage from "./GuestTestPage";

const routes = [
  { path: "/test-thu", element: <GuestTestPage />, access: "public", title: "Test năng lực miễn phí" },
];

export default routes;
