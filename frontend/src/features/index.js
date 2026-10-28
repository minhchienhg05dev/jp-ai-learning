// Gom route của mọi module. Phụ trách: Long (nhóm trưởng).
// Mỗi người chỉ sửa features/<module của mình>/routes.jsx; thêm module mới thì nhắn Long.
import authRoutes from "./auth/routes";
import passwordRoutes from "./password/routes";
import catalogRoutes from "./catalog/routes";
import guest_testRoutes from "./guest_test/routes";
import learningRoutes from "./learning/routes";
import quizRoutes from "./quiz/routes";
import aiRoutes from "./ai/routes";
import srsRoutes from "./srs/routes";
import examRoutes from "./exam/routes";
import profileRoutes from "./profile/routes";
import progressRoutes from "./progress/routes";
import feedbackRoutes from "./feedback/routes";
import admin_contentRoutes from "./admin_content/routes";
import admin_aiRoutes from "./admin_ai/routes";
import admin_usersRoutes from "./admin_users/routes";

export const featureRoutes = [
  ...authRoutes,
  ...passwordRoutes,
  ...catalogRoutes,
  ...guest_testRoutes,
  ...learningRoutes,
  ...quizRoutes,
  ...aiRoutes,
  ...srsRoutes,
  ...examRoutes,
  ...profileRoutes,
  ...progressRoutes,
  ...feedbackRoutes,
  ...admin_contentRoutes,
  ...admin_aiRoutes,
  ...admin_usersRoutes,
];
