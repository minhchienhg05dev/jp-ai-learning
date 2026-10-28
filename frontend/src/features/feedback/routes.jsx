// Route của module feedback - Phụ trách: Sơn (UC15, UC30)
// access: "public" (ai cũng vào được) | "learner" (đã đăng nhập) | "admin" (vai trò quản trị)
import TicketQueuePage from "./TicketQueuePage";

const routes = [
  { path: "/admin/bao-loi", element: <TicketQueuePage />, access: "admin", title: "Phiếu báo lỗi" },
];

export default routes;
