// Trang Google chuyển về sau khi chọn tài khoản (UC03, UC04) - Phụ trách: Chiến
// Supabase gắn token sau dấu #: /dang-nhap/google#access_token=...&refresh_token=...&expires_in=3600
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ADMIN_ROLES, useAuth } from "../../auth/AuthContext";
import { api } from "../../lib/api";
import AuthCard from "./AuthCard";

export default function GoogleCallbackPage() {
  const { saveSession } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return; // React dev chạy effect 2 lần, chỉ xử lý một lần
    started.current = true;

    const hash = new URLSearchParams(window.location.hash.slice(1));
    const query = new URLSearchParams(window.location.search);
    const failed = hash.get("error_description") || query.get("error_description");
    const accessToken = hash.get("access_token");
    const refreshToken = hash.get("refresh_token");
    // Xoá token khỏi thanh địa chỉ
    window.history.replaceState(null, "", window.location.pathname);

    if (failed || !accessToken || !refreshToken) {
      setError(failed ? `Google từ chối đăng nhập: ${failed}` : "Không nhận được thông tin đăng nhập từ Google");
      return;
    }
    api
      .post("/auth/oauth/complete", {
        access_token: accessToken,
        refresh_token: refreshToken,
        expires_in: Number(hash.get("expires_in")) || 3600,
      })
      .then((data) => {
        saveSession(data.access_token, data.user, data.refresh_token);
        navigate(ADMIN_ROLES.includes(data.user.role) ? "/admin" : "/hoc", { replace: true });
      })
      .catch((e) => setError(e.message));
  }, [navigate, saveSession]);

  if (!error) return <p className="p-6 text-center text-muted">Đang đăng nhập bằng Google...</p>;
  return (
    <AuthCard title="Đăng nhập Google chưa thành công">
      <p className="text-err">{error}</p>
      <Link to="/dang-nhap" className="mt-4 inline-block font-medium text-brand hover:underline">
        Thử lại
      </Link>
    </AuthCard>
  );
}
