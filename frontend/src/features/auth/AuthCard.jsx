// Khung và ô nhập dùng chung cho trang Đăng nhập, Đăng ký.
import BackBar from "../../components/BackButton";
import { LineStripe } from "../../components/transit";

export default function AuthCard({ title, subtitle, children, footer }) {
  return (
    <section className="mx-auto max-w-md px-4 py-8">
      <BackBar className="mb-5" />
      <div className="overflow-hidden rounded-2xl border border-line bg-surface">
        <LineStripe className="h-1.5" />
        <div className="p-6 sm:p-8">
          <h1 className="text-2xl font-bold">{title}</h1>
          {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </div>
      </div>
      {footer && <div className="mt-4 text-center text-sm text-muted">{footer}</div>}
    </section>
  );
}

export function Field({ label, id, error, ...props }) {
  return (
    <div className="mb-4">
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        className="w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
        {...props}
      />
      {error && <p className="mt-1 text-sm text-err">{error}</p>}
    </div>
  );
}

export function FormError({ message }) {
  if (!message) return null;
  return <p className="mb-4 rounded-lg bg-err/5 px-3 py-2 text-sm text-err">{message}</p>;
}

export function SubmitButton({ busy, children }) {
  return (
    <button
      type="submit"
      disabled={busy}
      className="w-full rounded-lg bg-brand py-3 font-semibold text-on-brand hover:bg-brand/90 disabled:opacity-60"
    >
      {busy ? "Đang xử lý..." : children}
    </button>
  );
}
