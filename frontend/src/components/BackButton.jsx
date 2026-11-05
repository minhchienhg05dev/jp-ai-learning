// Nút "Quay lại" dùng chung, đặt ở góc trên bên trái mỗi trang, cùng hàng với đường dẫn (breadcrumb).
//   <BackBar to="/hoc">...đường dẫn...</BackBar>   về trang cha
//   <BackBar />                                      trang cấp một (mục trên menu): về trang chủ
// Luôn về trang cha cố định (không dùng "trang vừa xem") để bấm liên tục không bị quay vòng.
import { ChevronLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";

// onClick: tự xử lý thay vì chuyển trang (ví dụ đang chơi dở thì dừng và xem kết quả)
export function BackButton({ to, label = "Quay lại", onClick, title }) {
  const navigate = useNavigate();
  const goBack = () => {
    if (onClick) onClick();
    else navigate(to || "/");
  };
  return (
    <button
      type="button"
      onClick={goBack}
      title={title}
      className="group inline-flex shrink-0 items-center gap-1 rounded-lg border border-line bg-surface py-1.5 pl-1.5 pr-3 text-sm font-medium text-ink/85 transition-colors hover:border-brand hover:text-brand"
    >
      <ChevronLeft size={18} className="transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
      {label}
    </button>
  );
}

export default function BackBar({ to, label, children, className = "" }) {
  return (
    <div className={`flex flex-wrap items-center gap-x-3 gap-y-2 ${className}`}>
      <BackButton to={to} label={label} />
      {children && (
        <nav className="flex min-w-0 flex-wrap items-center text-sm text-muted" aria-label="Vị trí">
          {children}
        </nav>
      )}
    </div>
  );
}

// Một mục trong đường dẫn: "A / B / C"
export function Crumb({ children, last }) {
  return (
    <>
      <span className={`truncate ${last ? "font-medium text-ink/85" : ""}`}>{children}</span>
      {!last && <span className="mx-2">/</span>}
    </>
  );
}
