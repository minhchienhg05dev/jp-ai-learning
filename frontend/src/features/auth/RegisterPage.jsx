// Đăng ký tài khoản (UC03) - Phụ trách: Chiến - Đợt 1
import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import { api } from "../../lib/api";
import AuthCard, { Field, FormError, SubmitButton } from "./AuthCard";
import GoogleButton, { OrDivider } from "./GoogleButton";
import { passwordChecks } from "./passwordRules";

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export default function RegisterPage() {
  const { saveSession, isLoggedIn } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ display_name: "", email: "", password: "", confirm: "", accept_terms: false });
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);

  if (isLoggedIn) return <Navigate to="/hoc" replace />;

  const set = (key) => (e) =>
    setForm((f) => ({ ...f, [key]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const checks = passwordChecks(form.password, form.email.trim());

  function validate() {
    if (form.display_name.trim().length < 2) return "Tên hiển thị cần ít nhất 2 ký tự";
    if (!EMAIL_RE.test(form.email.trim())) return "Email không hợp lệ";
    if (checks.some((c) => !c.ok)) return "Mật khẩu chưa đạt yêu cầu bên dưới";
    if (form.password !== form.confirm) return "Mật khẩu nhập lại không khớp";
    if (!form.accept_terms) return "Bạn cần đồng ý Điều khoản sử dụng";
    return "";
  }

  async function onSubmit(e) {
    e.preventDefault();
    const problem = validate();
    setError(problem);
    if (problem) return;
    setBusy(true);
    try {
      const data = await api.post("/auth/register", {
        display_name: form.display_name.trim(),
        email: form.email.trim(),
        password: form.password,
        accept_terms: form.accept_terms,
      });
      if (data.session) {
        saveSession(data.session.access_token, data.session.user, data.session.refresh_token);
        navigate("/hoc", { replace: true });
      } else {
        setDone(data.message);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (done)
    return (
      <AuthCard title="Kiểm tra email của bạn">
        <p>{done}</p>
        <Link to="/dang-nhap" className="mt-4 inline-block font-medium text-brand hover:underline">
          Về trang đăng nhập
        </Link>
      </AuthCard>
    );

  return (
    <AuthCard
      title="Tạo tài khoản"
      subtitle="Học tiếng Nhật theo lộ trình JLPT, miễn phí"
      footer={
        <>
          Đã có tài khoản?{" "}
          <Link to="/dang-nhap" className="font-medium text-brand hover:underline">
            Đăng nhập
          </Link>
        </>
      }
    >
      <GoogleButton note="Tiếp tục với Google nghĩa là bạn đồng ý Điều khoản sử dụng và Chính sách bảo mật" />
      <OrDivider />
      <form onSubmit={onSubmit} noValidate>
        <FormError message={error} />
        <Field id="display_name" label="Tên hiển thị" value={form.display_name} onChange={set("display_name")} autoComplete="nickname" />
        <Field id="email" label="Email" type="email" value={form.email} onChange={set("email")} autoComplete="email" />
        <Field
          id="password"
          label="Mật khẩu"
          type="password"
          value={form.password}
          onChange={set("password")}
          autoComplete="new-password"
        />
        <ul className="-mt-2 mb-4 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
          {checks.map((c) => (
            <li key={c.label} className={c.ok ? "text-ok" : "text-muted"}>
              {c.ok ? "✓" : "○"} {c.label}
            </li>
          ))}
        </ul>
        <Field
          id="confirm"
          label="Nhập lại mật khẩu"
          type="password"
          value={form.confirm}
          onChange={set("confirm")}
          autoComplete="new-password"
          error={form.confirm && form.confirm !== form.password ? "Chưa khớp với mật khẩu" : ""}
        />
        <label className="mb-5 flex items-start gap-2 text-sm">
          <input type="checkbox" checked={form.accept_terms} onChange={set("accept_terms")} className="mt-0.5 accent-brand" />
          <span>Tôi đồng ý Điều khoản sử dụng và Chính sách bảo mật</span>
        </label>
        <SubmitButton busy={busy}>Đăng ký</SubmitButton>
      </form>
    </AuthCard>
  );
}
