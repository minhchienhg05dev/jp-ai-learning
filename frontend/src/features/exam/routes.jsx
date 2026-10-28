// Route của module exam - Phụ trách: Long (UC11, UC13)
// access: "public" (ai cũng vào được) | "learner" (đã đăng nhập) | "admin" (vai trò quản trị)
import MockExamListPage from "./MockExamListPage";
import ListeningReadingPage from "./ListeningReadingPage";

const routes = [
  { path: "/thi-thu", element: <MockExamListPage />, access: "learner", title: "Thi thử JLPT" },
  { path: "/luyen-nghe-doc", element: <ListeningReadingPage />, access: "learner", title: "Luyện Nghe - Đọc hiểu" },
];

export default routes;
