// Chặn trang theo quyền: "public" | "learner" | "admin". Phụ trách: Chiến.
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext";

export default function RequireAccess({ access, children }) {
  const { loading, isLoggedIn, isAdmin } = useAuth();
  const location = useLocation();

  if (access === "public") return children;
  if (loading) return <p className="p-6 text-muted">Đang tải...</p>;
  if (!isLoggedIn) return <Navigate to="/dang-nhap" replace state={{ from: location.pathname }} />;
  if (access === "admin" && !isAdmin) {
    return <p className="p-6 text-err">Chỉ tài khoản Admin được vào trang này.</p>;
  }
  return children;
}
