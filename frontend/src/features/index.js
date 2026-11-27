// Gom route của mọi module. Route của từng module khai báo trong features/<module>/routes.jsx.
import authRoutes from "./auth/routes";
import passwordRoutes from "./password/routes";
import catalogRoutes from "./catalog/routes";
import guest_testRoutes from "./guest_test/routes";
import learningRoutes from "./learning/routes";
import kana_courseRoutes from "./kana_course/routes";
import quizRoutes from "./quiz/routes";
import aiRoutes from "./ai/routes";
import srsRoutes from "./srs/routes";
import examRoutes from "./exam/routes";
import profileRoutes from "./profile/routes";
import practiceRoutes from "./practice/routes";
import feedbackRoutes from "./feedback/routes";
import admin_contentRoutes from "./admin_content/routes";
import admin_aiRoutes from "./admin_ai/routes";
import admin_usersRoutes from "./admin_users/routes";
import brandRoutes from "./brand/routes";
import readingRoutes from "./reading/routes";

export const featureRoutes = [
  ...authRoutes,
  ...passwordRoutes,
  ...catalogRoutes,
  ...guest_testRoutes,
  ...learningRoutes,
  ...kana_courseRoutes,
  ...quizRoutes,
  ...aiRoutes,
  ...srsRoutes,
  ...examRoutes,
  ...profileRoutes,
  ...practiceRoutes,
  ...feedbackRoutes,
  ...admin_contentRoutes,
  ...admin_aiRoutes,
  ...admin_usersRoutes,
  ...brandRoutes,
  ...readingRoutes,
];
