// Route của module catalog - Phụ trách: Long (UC01)
// access: "public" (ai cũng vào được) | "learner" (đã đăng nhập) | "admin" (vai trò quản trị)
import RoadmapCatalogPage from "./RoadmapCatalogPage";
import RoadmapDetailPage from "./RoadmapDetailPage";

const routes = [
  { path: "/lo-trinh", element: <RoadmapCatalogPage />, access: "public", title: "Khóa học và lộ trình JLPT" },
  { path: "/lo-trinh/:code", element: <RoadmapDetailPage />, access: "public", title: "Chi tiết lộ trình" },
];

export default routes;
