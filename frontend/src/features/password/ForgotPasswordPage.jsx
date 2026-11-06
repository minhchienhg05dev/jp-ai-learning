// Quên mật khẩu (UC05): nhập email, nhận thư có liên kết đặt lại dùng một lần.
import { motion } from "motion/react";
import { MailCheck } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";
import AuthCard, { Field, FormError, SubmitButton } from "../auth/AuthCard";

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    if (!EMAIL_RE.test(email.trim())) return setError("Email không hợp lệ");
    setError("");
    setBusy(true);
    try {
      const data = await api.post("/auth/password/forgot", { email: email.trim() });
      setSent(data.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (sent)
    return (
      <AuthCard title="Kiểm tra hộp thư">
        <div className="flex flex-col items-center text-center">
          <motion.span
            className="flex h-20 w-20 items-center justify-center rounded-full bg-brand-soft text-brand"
            initial={{ scale: 0.6, opacity: 0, rotate: -20 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", bounce: 0.25, duration: 0.45 }}
          >
            <MailCheck size={38} />
          </motion.span>
          <p className="mt-4">{sent}</p>
          <p className="mt-2 text-sm text-muted">Không thấy thư? Xem thư mục Spam, hoặc gửi lại sau ít phút.</p>
          <div className="mt-5 flex gap-3">
            <Link to="/dang-nhap" className="btn btn-primary">
              Về đăng nhập
            </Link>
            <button className="btn btn-ghost" onClick={() => setSent("")}>
              Gửi lại
            </button>
          </div>
        </div>
      </AuthCard>
    );

  return (
    <AuthCard
      title="Quên mật khẩu"
      subtitle="Nhập email đã đăng ký, chúng tôi gửi liên kết đặt lại mật khẩu"
      footer={
        <>
          Nhớ ra rồi?{" "}
          <Link to="/dang-nhap" className="font-medium text-brand hover:underline">
            Đăng nhập
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate>
        <FormError message={error} />
        <Field id="email" label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        <SubmitButton busy={busy}>Gửi liên kết đặt lại</SubmitButton>
      </form>
      <p className="mt-4 text-xs text-muted">Liên kết dùng được một lần và hết hạn sau 15 phút.</p>
    </AuthCard>
  );
}
