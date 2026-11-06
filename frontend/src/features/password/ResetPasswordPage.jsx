// Đặt lại mật khẩu (UC05): mở từ liên kết trong thư. Supabase gắn access_token loại "recovery" sau dấu #.
import { motion } from "motion/react";
import { ShieldCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";
import AuthCard, { Field, FormError, SubmitButton } from "../auth/AuthCard";
import PasswordChecklist, { passwordOk } from "../auth/PasswordChecklist";

function readHash() {
  const params = new URLSearchParams(window.location.hash.slice(1));
  return {
    token: params.get("access_token"),
    type: params.get("type"),
    error: params.get("error_description"),
  };
}

export default function ResetPasswordPage() {
  const link = useMemo(readHash, []);
  const [form, setForm] = useState({ password: "", confirm: "" });
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);

  if (!link.token || link.error)
    return (
      <AuthCard title="Liên kết không dùng được">
        <p>{link.error ? decodeURIComponent(link.error.replace(/\+/g, " ")) : "Liên kết đặt lại đã hết hạn, đã được dùng, hoặc bị thiếu."}</p>
        <Link to="/quen-mat-khau" className="btn btn-primary mt-5">
          Gửi liên kết mới
        </Link>
      </AuthCard>
    );

  async function onSubmit(e) {
    e.preventDefault();
    if (!passwordOk(form.password)) return setError("Mật khẩu chưa đạt yêu cầu bên dưới");
    if (form.password !== form.confirm) return setError("Mật khẩu nhập lại không khớp");
    setError("");
    setBusy(true);
    try {
      const data = await api.post("/auth/password/reset", { access_token: link.token, new_password: form.password });
      window.history.replaceState(null, "", window.location.pathname); // xóa token khỏi thanh địa chỉ
      setDone(data.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (done)
    return (
      <AuthCard title="Đã đổi mật khẩu">
        <div className="flex flex-col items-center text-center">
          <motion.span
            className="flex h-20 w-20 items-center justify-center rounded-full bg-ok/15 text-ok"
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", bounce: 0.25, duration: 0.45 }}
          >
            <ShieldCheck size={38} />
          </motion.span>
          <p className="mt-4">{done}</p>
          <p className="mt-1 text-sm text-muted">Mọi thiết bị đang đăng nhập đã được đăng xuất.</p>
          <Link to="/dang-nhap" className="btn btn-primary mt-5">
            Đăng nhập
          </Link>
        </div>
      </AuthCard>
    );

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  return (
    <AuthCard title="Đặt mật khẩu mới" subtitle="Sau khi đổi, mọi phiên đăng nhập cũ sẽ bị đăng xuất">
      <form onSubmit={onSubmit} noValidate>
        <FormError message={error} />
        <Field id="password" label="Mật khẩu mới" type="password" value={form.password} onChange={set("password")} autoComplete="new-password" />
        <PasswordChecklist password={form.password} />
        <Field
          id="confirm"
          label="Nhập lại mật khẩu mới"
          type="password"
          value={form.confirm}
          onChange={set("confirm")}
          autoComplete="new-password"
          error={form.confirm && form.confirm !== form.password ? "Chưa khớp với mật khẩu" : ""}
        />
        <SubmitButton busy={busy}>Đổi mật khẩu</SubmitButton>
      </form>
    </AuthCard>
  );
}
