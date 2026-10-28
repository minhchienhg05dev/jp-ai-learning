// Route của module srs - Phụ trách: Chiến (UC22)
// access: "public" (ai cũng vào được) | "learner" (đã đăng nhập) | "admin" (vai trò quản trị)
import SmartReviewPage from "./SmartReviewPage";

const routes = [
  { path: "/on-tap", element: <SmartReviewPage />, access: "learner", title: "Ôn tập hôm nay" },
];

export default routes;
