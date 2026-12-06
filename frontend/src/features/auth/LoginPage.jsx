// Đăng nhập (UC04) - Phụ trách: Chiến - Đợt 1
import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ADMIN_ROLES, useAuth } from "../../auth/AuthContext";
import { api } from "../../lib/api";
import AuthCard, { Field, FormError, SubmitButton } from "./AuthCard";
import GoogleButton, { OrDivider } from "./GoogleButton";

export default function LoginPage() {
  const { saveSession, isLoggedIn, isAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Đã đăng nhập (kể cả ngay sau khi bấm Đăng nhập): về trang trước đó, Admin vào /admin, học viên vào Trang chủ
  // (trang nhẹ, hiện ngay; lộ trình được Layout tải ngầm nên bấm sang Lộ trình là có sẵn)
  if (isLoggedIn) return <Navigate to={location.state?.from || (isAdmin ? "/admin" : "/")} replace />;

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const data = await api.post("/auth/login", { email: email.trim(), password });
      saveSession(data.access_token, data.user, data.refresh_token);
      const fallback = ADMIN_ROLES.includes(data.user.role) ? "/admin" : "/";
      navigate(location.state?.from || fallback, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard
      photo="login"
      title="Đăng nhập"
      subtitle="Tiếp tục lộ trình học tiếng Nhật của bạn"
      footer={
        <>
          Chưa có tài khoản?{" "}
          <Link to="/dang-ky" className="font-medium text-brand hover:underline">
            Đăng ký
          </Link>
        </>
      }
    >
      {location.state?.message && (
        <p className="mb-4 rounded-lg bg-ok/5 px-3 py-2 text-sm text-ok">{location.state.message}</p>
      )}
      <GoogleButton />
      <OrDivider />
      <form onSubmit={onSubmit} noValidate>
        <FormError message={error} />
        <Field
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <Field
          id="password"
          label="Mật khẩu"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <div className="-mt-2 mb-4 text-right text-sm">
          <Link to="/quen-mat-khau" className="text-muted hover:text-brand">
            Quên mật khẩu?
          </Link>
        </div>
        <SubmitButton busy={busy}>Đăng nhập</SubmitButton>
      </form>
    </AuthCard>
  );
}
